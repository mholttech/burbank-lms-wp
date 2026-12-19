/* eslint-disable camelcase -- REST contract field names. */
import { createRoot, useEffect, useState } from '@wordpress/element';
import {
	Button,
	Modal,
	Notice,
	SelectControl,
	Spinner,
	TextControl,
} from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';

const config = window.burbankLmsTraining || {};
const clockBootMs = Date.now();

function currentSiteDate() {
	if ( config.serverNow ) {
		const elapsed = Date.now() - clockBootMs;
		return new Date( Number( config.serverNow ) * 1000 + elapsed );
	}
	return new Date();
}

function formatSiteClock( date, timeZone ) {
	try {
		return new Intl.DateTimeFormat( undefined, {
			timeZone: timeZone || 'UTC',
			weekday: 'short',
			month: 'short',
			day: 'numeric',
			hour: 'numeric',
			minute: '2-digit',
			timeZoneName: 'short',
		} ).format( date );
	} catch {
		return date.toUTCString();
	}
}

function SiteClock() {
	const timeZone = config.timezone || 'UTC';
	const [ now, setNow ] = useState( () => currentSiteDate() );
	useEffect( () => {
		const id = setInterval( () => setNow( currentSiteDate() ), 30000 );
		return () => clearInterval( id );
	}, [] );
	return (
		<p className="bfc-training__site-clock" aria-live="off">
			{ sprintf(
				/* translators: 1: timezone name, 2: formatted current date/time. */
				__( 'Site timezone: %1$s — %2$s', 'burbank-lms' ),
				timeZone,
				formatSiteClock( now, timeZone )
			) }
		</p>
	);
}

async function request( path, method = 'GET', body ) {
	const response = await fetch( config.restUrl + path, {
		method,
		headers: {
			'Content-Type': 'application/json',
			'X-WP-Nonce': config.nonce,
		},
		body: body ? JSON.stringify( body ) : undefined,
	} );
	const data = await response.json();
	if ( ! response.ok ) {
		throw new Error(
			data.message || __( 'Request failed.', 'burbank-lms' )
		);
	}
	return data;
}

function inviteStatusMeta( row ) {
	if ( row.revoked ) {
		return {
			label: __( 'Revoked', 'burbank-lms' ),
			tone: 'is-revoked',
		};
	}
	if ( row.active ) {
		return {
			label: __( 'Active', 'burbank-lms' ),
			tone: 'is-active',
		};
	}
	return {
		label: __( 'Inactive', 'burbank-lms' ),
		tone: 'is-inactive',
	};
}

function accessStatusMeta( row ) {
	if ( row.suspended ) {
		return {
			label: __( 'Suspended', 'burbank-lms' ),
			tone: 'is-suspended',
		};
	}
	if ( row.access ) {
		return {
			label: __( 'Granted', 'burbank-lms' ),
			tone: 'is-granted',
		};
	}
	return {
		label: __( 'Not granted', 'burbank-lms' ),
		tone: 'is-inactive',
	};
}

function App() {
	const tab =
		new URLSearchParams( window.location.search ).get( 'page' ) ===
		'burbank-lms-learners'
			? 'learners'
			: 'invites';
	const [ rows, setRows ] = useState( [] );
	const [ search, setSearch ] = useState( '' );
	const [ query, setQuery ] = useState( '' );
	const [ page, setPage ] = useState( 1 );
	const [ total, setTotal ] = useState( 0 );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ notice, setNotice ] = useState( '' );
	const [ code, setCode ] = useState( '' );
	const [ inviteUrl, setInviteUrl ] = useState( '' );
	const [ reload, setReload ] = useState( 0 );
	const [ invite, setInvite ] = useState( {
		label: '',
		kind: 'multi',
		max_uses: '',
		expires_at: '',
		bound_email: '',
	} );
	const [ editing, setEditing ] = useState( null );
	const [ name, setName ] = useState( '' );

	useEffect( () => {
		let active = true;
		setBusy( true );
		setError( '' );
		request(
			tab === 'invites'
				? '/invites'
				: `/learners?page=${ page }&search=${ encodeURIComponent(
						query
					) }`
		)
			.then( ( data ) => {
				if ( active ) {
					setRows( tab === 'invites' ? data : data.items );
					setTotal( data.total || 0 );
				}
			} )
			.catch( ( err ) => {
				if ( active ) {
					setError( err.message );
				}
			} )
			.finally( () => {
				if ( active ) {
					setBusy( false );
				}
			} );
		return () => {
			active = false;
		};
	}, [ tab, page, query, reload ] );

	async function mutate( path, method, body ) {
		setBusy( true );
		setError( '' );
		setNotice( '' );
		try {
			const data = await request( path, method, body );
			setNotice( __( 'Saved.', 'burbank-lms' ) );
			setReload( ( current ) => current + 1 );
			return data;
		} catch ( err ) {
			setError( err.message );
			return null;
		} finally {
			setBusy( false );
		}
	}

	const activeInviteCount =
		tab === 'invites'
			? rows.filter( ( row ) => ! row.revoked && row.active ).length
			: 0;
	const totalInviteUses =
		tab === 'invites'
			? rows.reduce(
					( sum, row ) => sum + ( Number( row.uses ) || 0 ),
					0
				)
			: 0;

	const coursesUrl = config.coursesUrl || 'edit.php?post_type=bfc_course';
	const invitesUrl =
		config.invitesUrl ||
		'edit.php?post_type=bfc_course&page=burbank-lms-site-invites';
	const learnersUrl =
		config.learnersUrl ||
		'edit.php?post_type=bfc_course&page=burbank-lms-learners';
	const totalPages = Math.max( 1, Math.ceil( total / 20 ) );

	const screenTitle =
		tab === 'invites'
			? __( 'Site Invites', 'burbank-lms' )
			: __( 'Training Access', 'burbank-lms' );
	const screenLede =
		tab === 'invites'
			? __(
					'Issue and manage site registration invite codes for new learners.',
					'burbank-lms'
				)
			: __(
					'Manage learner training access, email verification, and audited certificate names.',
					'burbank-lms'
				);

	return (
		<div className="bfc-training">
			<header className="bfc-training__header">
				<div className="bfc-training__header-bar">
					<div>
						<span className="bfc-training__kicker">
							{ __( 'Training Operations', 'burbank-lms' ) }
						</span>
						<h1>{ screenTitle }</h1>
						<p>{ screenLede }</p>
					</div>
					<div className="bfc-training__header-meta">
						{ config.isStaging && (
							<p className="bfc-training__context">
								<span className="bfc-admin-badge is-staging">
									{ __(
										'Staging environment',
										'burbank-lms'
									) }
								</span>
							</p>
						) }
						<SiteClock />
						<nav
							className="bfc-training__utility-nav"
							aria-label={ __(
								'Training administration',
								'burbank-lms'
							) }
						>
							<a href={ coursesUrl }>
								{ __( 'Courses', 'burbank-lms' ) }
							</a>
							<a
								href={ invitesUrl }
								aria-current={
									tab === 'invites' ? 'page' : undefined
								}
							>
								{ __( 'Site Invites', 'burbank-lms' ) }
							</a>
							<a
								href={ learnersUrl }
								aria-current={
									tab === 'learners' ? 'page' : undefined
								}
							>
								{ __( 'Training Access', 'burbank-lms' ) }
							</a>
						</nav>
					</div>
				</div>
			</header>

			<main className="bfc-training__content">
				{ error && (
					<Notice
						status="error"
						isDismissible
						onRemove={ () => setError( '' ) }
					>
						{ error }
					</Notice>
				) }
				{ notice && (
					<Notice
						status="success"
						isDismissible
						onRemove={ () => setNotice( '' ) }
					>
						{ notice }
					</Notice>
				) }

				{ tab === 'invites' ? (
					<div className="bfc-training__content">
						<div className="bfc-training__kpi-strip">
							<div className="bfc-training__kpi is-spotlight">
								<span className="bfc-training__kpi-label">
									{ __( 'Active invites', 'burbank-lms' ) }
								</span>
								<strong className="bfc-training__kpi-value">
									{ activeInviteCount }
								</strong>
							</div>
							<div className="bfc-training__kpi">
								<span className="bfc-training__kpi-label">
									{ __( 'Total invites', 'burbank-lms' ) }
								</span>
								<strong className="bfc-training__kpi-value">
									{ rows.length }
								</strong>
							</div>
							<div className="bfc-training__kpi">
								<span className="bfc-training__kpi-label">
									{ __( 'Total redemptions', 'burbank-lms' ) }
								</span>
								<strong className="bfc-training__kpi-value">
									{ totalInviteUses }
								</strong>
							</div>
						</div>

						<section className="bfc-training__panel">
							<div className="bfc-training__panel-head">
								<div>
									<h2>
										{ __(
											'Create site invite',
											'burbank-lms'
										) }
									</h2>
									<p>
										{ __(
											'Generate an invite code and shareable registration link for new learners.',
											'burbank-lms'
										) }
									</p>
								</div>
							</div>
							<div className="bfc-training__panel-body">
								<form
									onSubmit={ async ( event ) => {
										event.preventDefault();
										setCode( '' );
										setInviteUrl( '' );
										const data = await mutate(
											'/invites',
											'POST',
											invite
										);
										if ( data ) {
											setCode( data.plaintext );
											setInviteUrl( data.url || '' );
										}
									} }
								>
									<div className="bfc-training__fields">
										<TextControl
											label={ __(
												'Label',
												'burbank-lms'
											) }
											value={ invite.label }
											onChange={ ( value ) =>
												setInvite( {
													...invite,
													label: value,
												} )
											}
											__nextHasNoMarginBottom
											__next40pxDefaultSize
										/>
										<SelectControl
											label={ __(
												'Kind',
												'burbank-lms'
											) }
											value={ invite.kind }
											options={ [
												{
													label: __(
														'Multi-use',
														'burbank-lms'
													),
													value: 'multi',
												},
												{
													label: __(
														'One-time',
														'burbank-lms'
													),
													value: 'once',
												},
											] }
											onChange={ ( value ) =>
												setInvite( {
													...invite,
													kind: value,
												} )
											}
											__nextHasNoMarginBottom
											__next40pxDefaultSize
										/>
										{ invite.kind === 'multi' && (
											<TextControl
												type="number"
												min="1"
												label={ __(
													'Maximum uses (blank for unlimited)',
													'burbank-lms'
												) }
												value={ invite.max_uses }
												onChange={ ( value ) =>
													setInvite( {
														...invite,
														max_uses: value,
													} )
												}
												__nextHasNoMarginBottom
												__next40pxDefaultSize
											/>
										) }
										<TextControl
											type="email"
											label={ __(
												'Bound email (optional)',
												'burbank-lms'
											) }
											value={ invite.bound_email }
											onChange={ ( value ) =>
												setInvite( {
													...invite,
													bound_email: value,
												} )
											}
											__nextHasNoMarginBottom
											__next40pxDefaultSize
										/>
										<TextControl
											label={ __(
												'Expires at (UTC, YYYY-MM-DD HH:MM:SS)',
												'burbank-lms'
											) }
											value={ invite.expires_at }
											onChange={ ( value ) =>
												setInvite( {
													...invite,
													expires_at: value,
												} )
											}
											__nextHasNoMarginBottom
											__next40pxDefaultSize
										/>
									</div>
									<div className="bfc-training__form-actions">
										<Button
											type="submit"
											variant="primary"
											disabled={ busy }
										>
											{ __(
												'Create invite',
												'burbank-lms'
											) }
										</Button>
									</div>
								</form>
								{ code && (
									<div
										className="bfc-training__invite-created"
										role="status"
									>
										<p>
											{ __(
												'Copy this code now. It is shown only once.',
												'burbank-lms'
											) }
										</p>
										<div>
											<code>{ code }</code>
										</div>
										{ inviteUrl && (
											<p className="bfc-training__invite-url">
												<a href={ inviteUrl }>
													{ inviteUrl }
												</a>
											</p>
										) }
										<div className="bfc-training__actions">
											<Button
												variant="secondary"
												onClick={ async () => {
													try {
														await navigator.clipboard.writeText(
															code
														);
														setNotice(
															__(
																'Code copied.',
																'burbank-lms'
															)
														);
													} catch {
														setError(
															__(
																'Copy the displayed code manually.',
																'burbank-lms'
															)
														);
													}
												} }
											>
												{ __(
													'Copy code',
													'burbank-lms'
												) }
											</Button>
											{ inviteUrl && (
												<Button
													variant="secondary"
													onClick={ async () => {
														try {
															await navigator.clipboard.writeText(
																inviteUrl
															);
															setNotice(
																__(
																	'Invite link copied.',
																	'burbank-lms'
																)
															);
														} catch {
															setError(
																__(
																	'Copy the invite link manually.',
																	'burbank-lms'
																)
															);
														}
													} }
												>
													{ __(
														'Copy invite link',
														'burbank-lms'
													) }
												</Button>
											) }
											<Button
												variant="tertiary"
												onClick={ () => {
													setCode( '' );
													setInviteUrl( '' );
												} }
											>
												{ __(
													'Dismiss',
													'burbank-lms'
												) }
											</Button>
										</div>
									</div>
								) }
							</div>
						</section>

						<section className="bfc-training__panel">
							<div className="bfc-training__panel-head">
								<div>
									<h2>
										{ __( 'Site invites', 'burbank-lms' ) }
									</h2>
									<p>
										{ __(
											'Active and historical registration codes issued for this site.',
											'burbank-lms'
										) }
									</p>
								</div>
							</div>
							<div className="bfc-training__panel-body">
								{ ! busy && ! rows.length ? (
									<p className="bfc-training__empty-state">
										{ __(
											'No site invites have been created yet.',
											'burbank-lms'
										) }
									</p>
								) : (
									<div className="bfc-training__scroll">
										<table className="widefat">
											<thead>
												<tr>
													{ [
														__(
															'Label',
															'burbank-lms'
														),
														__(
															'Kind',
															'burbank-lms'
														),
														__(
															'Uses',
															'burbank-lms'
														),
														__(
															'Bound email',
															'burbank-lms'
														),
														__(
															'Expiry (UTC)',
															'burbank-lms'
														),
														__(
															'Status',
															'burbank-lms'
														),
														__(
															'Actions',
															'burbank-lms'
														),
													].map( ( label ) => (
														<th key={ label }>
															{ label }
														</th>
													) ) }
												</tr>
											</thead>
											<tbody>
												{ rows.map( ( row ) => {
													const status =
														inviteStatusMeta( row );
													return (
														<tr key={ row.id }>
															<td>
																<strong>
																	{ row.label ||
																		`#${ row.id }` }
																</strong>
															</td>
															<td>
																{ row.kind }
															</td>
															<td>
																{ row.uses } /{ ' ' }
																{ row.max_uses ||
																	( row.kind ===
																	'once'
																		? 1
																		: '∞' ) }
															</td>
															<td>
																{ row.bound_email ||
																	'—' }
															</td>
															<td>
																{ row.expires_at ||
																	'—' }
															</td>
															<td>
																<span
																	className={ `bfc-admin-badge ${ status.tone }` }
																>
																	{
																		status.label
																	}
																</span>
															</td>
															<td>
																{ ! row.revoked ? (
																	<Button
																		variant="tertiary"
																		isDestructive
																		disabled={
																			busy
																		}
																		onClick={ () =>
																			mutate(
																				`/invites/${ row.id }`,
																				'DELETE'
																			)
																		}
																	>
																		{ __(
																			'Revoke',
																			'burbank-lms'
																		) }
																	</Button>
																) : (
																	'—'
																) }
															</td>
														</tr>
													);
												} ) }
											</tbody>
										</table>
									</div>
								) }
							</div>
						</section>
					</div>
				) : (
					<div className="bfc-training__content">
						<section className="bfc-training__panel">
							<div className="bfc-training__panel-head">
								<div>
									<h2>{ __( 'Learners', 'burbank-lms' ) }</h2>
									<p>
										{ __(
											'Search accounts to grant or suspend training access, resend verification, or audit certificate names.',
											'burbank-lms'
										) }
									</p>
								</div>
								<span className="bfc-training__pagination-meta">
									{ sprintf(
										/* translators: %d: total matching learner accounts. */
										__( '%d matching', 'burbank-lms' ),
										total
									) }
								</span>
							</div>
							<div className="bfc-training__panel-body">
								<form
									className="bfc-training__search"
									onSubmit={ ( event ) => {
										event.preventDefault();
										setPage( 1 );
										setQuery( search );
									} }
								>
									<TextControl
										label={ __(
											'Search accounts',
											'burbank-lms'
										) }
										placeholder={ __(
											'Search by name, login, or email',
											'burbank-lms'
										) }
										value={ search }
										onChange={ setSearch }
										__nextHasNoMarginBottom
										__next40pxDefaultSize
									/>
									<Button
										type="submit"
										variant="secondary"
										disabled={ busy }
									>
										{ __( 'Search', 'burbank-lms' ) }
									</Button>
								</form>

								{ ! busy && ! rows.length ? (
									<p className="bfc-training__empty-state">
										{ __(
											'No matching learner accounts found.',
											'burbank-lms'
										) }
									</p>
								) : (
									<div className="bfc-training__scroll">
										<table className="widefat">
											<thead>
												<tr>
													{ [
														__(
															'Name / email',
															'burbank-lms'
														),
														__(
															'Certificate name',
															'burbank-lms'
														),
														__(
															'Access',
															'burbank-lms'
														),
														__(
															'Verified',
															'burbank-lms'
														),
														__(
															'Actions',
															'burbank-lms'
														),
													].map( ( label ) => (
														<th key={ label }>
															{ label }
														</th>
													) ) }
												</tr>
											</thead>
											<tbody>
												{ rows.map( ( row ) => {
													const access =
														accessStatusMeta( row );
													return (
														<tr key={ row.id }>
															<td>
																<div className="bfc-training__user-cell">
																	<strong>
																		{
																			row.name
																		}
																	</strong>
																	<span>
																		{
																			row.email
																		}
																	</span>
																</div>
															</td>
															<td>
																<div className="bfc-training__cert-cell">
																	<span>
																		{ row.legal_name ||
																			'—' }
																	</span>
																	<Button
																		variant="secondary"
																		size="small"
																		disabled={
																			busy
																		}
																		onClick={ () => {
																			setEditing(
																				row
																			);
																			setName(
																				row.legal_name ||
																					''
																			);
																		} }
																	>
																		{ __(
																			'Correct name',
																			'burbank-lms'
																		) }
																	</Button>
																</div>
															</td>
															<td>
																<span
																	className={ `bfc-admin-badge ${ access.tone }` }
																>
																	{
																		access.label
																	}
																</span>
															</td>
															<td>
																<span
																	className={ `bfc-admin-badge ${
																		row.verified
																			? 'is-verified'
																			: 'is-warning'
																	}` }
																>
																	{ row.verified
																		? __(
																				'Yes',
																				'burbank-lms'
																			)
																		: __(
																				'No',
																				'burbank-lms'
																			) }
																</span>
															</td>
															<td>
																<div className="bfc-training__actions">
																	<Button
																		disabled={
																			busy
																		}
																		variant="secondary"
																		onClick={ () =>
																			mutate(
																				`/learners/${ row.id }`,
																				'POST',
																				{
																					operation:
																						row.access
																							? 'revoke'
																							: 'grant',
																				}
																			)
																		}
																	>
																		{ row.access
																			? __(
																					'Revoke access',
																					'burbank-lms'
																				)
																			: __(
																					'Grant access',
																					'burbank-lms'
																				) }
																	</Button>
																	<Button
																		disabled={
																			busy
																		}
																		variant="tertiary"
																		isDestructive={
																			! row.suspended
																		}
																		onClick={ () =>
																			mutate(
																				`/learners/${ row.id }`,
																				'POST',
																				{
																					operation:
																						row.suspended
																							? 'reactivate'
																							: 'suspend',
																				}
																			)
																		}
																	>
																		{ row.suspended
																			? __(
																					'Reactivate',
																					'burbank-lms'
																				)
																			: __(
																					'Suspend',
																					'burbank-lms'
																				) }
																	</Button>
																	{ ! row.verified &&
																		row.access &&
																		! row.suspended && (
																			<Button
																				disabled={
																					busy
																				}
																				variant="secondary"
																				onClick={ () =>
																					mutate(
																						`/learners/${ row.id }`,
																						'POST',
																						{
																							operation:
																								'resend',
																						}
																					)
																				}
																			>
																				{ __(
																					'Resend verification',
																					'burbank-lms'
																				) }
																			</Button>
																		) }
																</div>
															</td>
														</tr>
													);
												} ) }
											</tbody>
										</table>
									</div>
								) }

								<div className="bfc-training__pagination">
									<span className="bfc-training__pagination-meta">
										{ sprintf(
											/* translators: 1: current page number, 2: total page count. */
											__(
												'Page %1$d of %2$d',
												'burbank-lms'
											),
											page,
											totalPages
										) }
									</span>
									<div className="bfc-training__actions">
										<Button
											variant="secondary"
											disabled={ busy || page === 1 }
											onClick={ () =>
												setPage( page - 1 )
											}
										>
											{ __( 'Previous', 'burbank-lms' ) }
										</Button>
										<Button
											variant="secondary"
											disabled={
												busy || page * 20 >= total
											}
											onClick={ () =>
												setPage( page + 1 )
											}
										>
											{ __( 'Next', 'burbank-lms' ) }
										</Button>
									</div>
								</div>
							</div>
						</section>
					</div>
				) }
			</main>

			{ editing && (
				<Modal
					title={ __( 'Correct certificate name', 'burbank-lms' ) }
					className="bfc-training__modal"
					onRequestClose={ () => setEditing( null ) }
				>
					<form
						className="bfc-training__modal-form"
						onSubmit={ async ( event ) => {
							event.preventDefault();
							const data = await mutate(
								`/learners/${ editing.id }`,
								'POST',
								{
									operation: 'legal_name',
									legal_name: name,
								}
							);
							if ( data ) {
								setEditing( null );
							}
						} }
					>
						<p className="bfc-training__modal-note">
							{ sprintf(
								/* translators: %s: learner display name or email. */
								__(
									'Updating the certificate name for %s is audited. Previously issued certificates keep the name printed on them.',
									'burbank-lms'
								),
								editing.name || editing.email
							) }
						</p>
						<TextControl
							label={ __(
								'Correct certificate name (audited)',
								'burbank-lms'
							) }
							value={ name }
							onChange={ setName }
							required
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
						<div className="bfc-training__modal-actions">
							<Button
								variant="secondary"
								onClick={ () => setEditing( null ) }
							>
								{ __( 'Cancel', 'burbank-lms' ) }
							</Button>
							<Button
								type="submit"
								variant="primary"
								disabled={ busy }
							>
								{ __( 'Save correction', 'burbank-lms' ) }
							</Button>
						</div>
					</form>
				</Modal>
			) }

			{ busy && (
				<div
					className="bfc-training__sync-pill"
					role="status"
					aria-live="polite"
				>
					<Spinner />
					<span>{ __( 'Syncing…', 'burbank-lms' ) }</span>
				</div>
			) }
		</div>
	);
}

createRoot( document.getElementById( 'burbank-lms-training' ) ).render(
	<App />
);
