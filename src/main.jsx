import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import QRCode from 'qrcode';
import krmuLogo from './assets/images.png';
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, Building2, CheckCircle2, ChevronRight, ClipboardList, Clock3, LayoutDashboard, LogOut, MapPin, Moon, Plus, QrCode, Search, Sun, Wrench } from 'lucide-react';
import './style.css';

const statuses = ['Reported', 'Assigned', 'In Progress', 'Resolved'];
const slug = value => value.toLowerCase().replaceAll(' ', '-');
const date = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const roomLink = code => new URL('/?room=' + encodeURIComponent(code), location.origin).href;
const getRoomCode = () => new URLSearchParams(location.search).get('room');
const overdue = ticket => ticket.status !== 'Resolved' && Date.now() - Date.parse(ticket.createdAt) > 72 * 60 * 60 * 1000;

async function request(path, token, { method = 'GET', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch('/api' + path, { method, headers, body });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw Object.assign(new Error(problem.error || 'Could not connect to CampusFix. Check that the server is running.'), { status: response.status });
  }
  return response.headers.get('content-type')?.includes('application/json') ? response.json() : response.blob();
}

const Brand = ({ showLogo = false }) => (
  <div className="brand">
    {showLogo ? (
      <img src={krmuLogo} alt="K.R. Mangalam University logo" />
    ) : (
      <span><Wrench size={20} /></span>
    )}
    <div>
      CampusFix
      <small>MAINTENANCE PORTAL</small>
    </div>
  </div>
);

const Status = ({ value }) => <span className={'badge ' + slug(value)}><i/>{value}</span>;
const ErrorMessage = ({ message }) => message && <p className="notice error" role="alert">{message}</p>;

function ThemeButton({ theme, toggle }) {
  return <button className="icon-button" onClick={toggle} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title="Change theme">{theme === 'light' ? <Moon size={19}/> : <Sun size={19}/>}</button>;
}

function Auth({ onLogin, config, theme, toggle, initialError }) {
  const roomQuery = getRoomCode();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState(initialError || '');
  const [busy, setBusy] = useState(false);
  async function authenticate(data, creating = register) {
    setBusy(true);
    setError('');
    try { onLogin(await request(creating ? '/auth/register' : '/auth/login', '', { method: 'POST', body: data })); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="auth-layout">
    <section className="auth-brand"><Brand showLogo/><div className="auth-intro"><div className="eyebrow"><Building2 size={16}/> CAMPUS SERVICES</div><h1>A better campus starts with a report.</h1><p>Report a maintenance issue, follow its progress, and see when it’s fixed.</p><div className="auth-steps"><span>Report</span><ChevronRight size={15}/><span>Track</span><ChevronRight size={15}/><span>Resolve</span></div></div><div className="auth-footer">Campus maintenance, in one place.</div></section>
    <section className="auth-side"><div className="auth-theme"><ThemeButton theme={theme} toggle={toggle}/></div><div className="auth-form">
      <span className="eyebrow">{register ? 'STUDENT REGISTRATION' : 'YOUR CAMPUS WORKSPACE'}</span>
      <h2>{register ? 'Create an account' : 'Welcome back'}</h2><p className="muted">{roomQuery ? 'Sign in as a student to report an issue for ' + roomQuery + '.' : register ? 'Create a student account to submit maintenance reports.' : 'Sign in to access your CampusFix dashboard.'}</p>
      <ErrorMessage message={error || initialError}/>
      <form onSubmit={event => { event.preventDefault(); authenticate(Object.fromEntries(new FormData(event.currentTarget))); }}>
        {register && <label>Full name<input name="name" required minLength={2} maxLength={80} autoComplete="name"/></label>}
        <label>Email address<input type="email" name="email" placeholder="you@example.com" required autoComplete="username"/></label>
        <label>Password<input type="password" name="password" placeholder={register ? 'At least 12 characters' : 'Enter your password'} required minLength={register ? 12 : undefined} autoComplete={register ? 'new-password' : 'current-password'}/></label>
        <button className="primary wide" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}<ArrowRight size={17}/></button>
      </form>
      <p className="switch-auth">{register ? 'Already have an account?' : 'New to CampusFix?'} <button className="text-button" onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Sign in' : 'Create a student account'}</button></p>
      {config.demo && <div className="demo"><small>LOCAL DEMO ACCESS</small><div>{['student', 'admin', 'technician'].map(role => <button disabled={busy} key={role} onClick={() => authenticate({ email: role + '@campusfix.test', password: 'CampusFixDemo26!' }, false)}>{role}</button>)}</div></div>}
    </div></section>
  </main>;
}

function PhotoField({ required = false }) {
  return <label>{required ? 'Repair photo' : 'Issue photo (optional)'}<small>PNG, JPEG or WebP · Up to 3 MB</small><input type="file" name="photo" required={required} accept="image/png,image/jpeg,image/webp"/></label>;
}

function Report({ config, locations, submit, busy, prefill }) {
  return <div className="panel form-panel"><h2>Issue details</h2><p className="muted">Describe what needs attention and where it happened.</p>
    <form onSubmit={e => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <label>Issue title<input required name="title" placeholder="e.g. Projector won’t turn on" minLength={5} maxLength={100}/></label>
      <div className="form-grid"><label>Category<select required name="category" defaultValue=""><option value="" disabled>Choose a category</option>{config.categories.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Location<select key={prefill || 'none'} required name="location" defaultValue={prefill || ''}><option value="" disabled>Choose a location</option>{locations.map(item => <option key={item._id} value={item._id}>{item.building} · {item.room}</option>)}</select></label></div>
      <label>Description<textarea required name="description" rows={5} minLength={10} maxLength={1600} placeholder="What happened? Add any details that will help the technician."/></label>
      <PhotoField/><button className="primary" disabled={busy}><Plus size={17}/>{busy ? 'Submitting…' : 'Submit report'}</button>
    </form></div>;
}

function LocationCard({ item }) {
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  async function show() {
    if (qr) return setQr('');
    try { setQr(await QRCode.toDataURL(roomLink(item.code), { width: 256, margin: 2 })); }
    catch { setError('Could not generate the QR code.'); }
  }
  return <article className="panel location-card"><div className="location-icon"><MapPin size={22}/></div><small>{item.code}</small><h3>{item.room}</h3><p className="muted">{item.building}</p><button className="secondary" onClick={show}><QrCode size={17}/>{qr ? 'Hide QR' : 'Show room QR'}</button><ErrorMessage message={error}/>
    {qr && <div className="qr-content"><img width="150" height="150" alt={'QR code for ' + item.room} src={qr}/><a className="secondary" download={item.code + '.png'} href={qr}><ArrowDownToLine size={16}/>Download</a><a href={roomLink(item.code)}>Open room link <ArrowUpRight size={14}/></a></div>}
  </article>;
}

function Photo({ id, kind, token }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    let objectUrl;
    request('/tickets/' + id + '/photos/' + kind, token)
      .then(blob => { if (live) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); } })
      .catch(err => { if (live) setError(err.message); });
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id, kind, token]);
  return <div className="photo"><h3>{kind === 'issue' ? 'Issue photo' : 'Repair proof'}</h3><ErrorMessage message={error}/>{url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={kind === 'issue' ? 'Reported issue' : 'Completed repair'}/></a> : !error && <p className="muted">Loading photo…</p>}</div>;
}

function Detail({ ticket, user, token, technicians, config, update, busy }) {
  const submit = (event, route, multipart = false) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (multipart && !data.get('photo')?.size) data.delete('photo');
    update('/tickets/' + ticket._id + '/' + route, multipart ? data : Object.fromEntries(data));
  };
  const techStatus = { Assigned: 'In Progress', 'In Progress': 'Resolved' }[ticket.status];
  return <div className="detail-grid"><div>
    <section className="panel ticket-detail"><div className="detail-labels"><Status value={ticket.status}/><span className={'priority ' + slug(ticket.priority)}>{ticket.priority} priority</span></div>
      <h2>{ticket.title}</h2><div className="ticket-location"><MapPin size={17}/>{ticket.location?.building} · {ticket.location?.room}</div><p>{ticket.description}</p>
      <dl><div><dt>Category</dt><dd>{ticket.category}</dd></div><div><dt>Reported by</dt><dd>{ticket.student?.name}</dd></div><div><dt>Technician</dt><dd>{ticket.technician?.name || 'Awaiting assignment'}</dd></div></dl>
      <div className="photos">{ticket.hasIssuePhoto && <Photo key="issue" id={ticket._id} kind="issue" token={token}/>}
      {ticket.hasRepairPhoto && <Photo key={ticket.updatedAt} id={ticket._id} kind="repair" token={token}/>}</div>
    </section>
    {user.role === 'admin' && ticket.status !== 'Resolved' && <section className="panel form-panel"><h2>Assign work</h2>
      <form key={ticket.updatedAt} onSubmit={e => submit(e, 'assign')}><div className="form-grid">
        <label>Technician<select name="technicianId" required defaultValue={ticket.technician?._id || ''}><option value="" disabled>Select technician</option>{technicians.map(person => <option key={person._id} value={person._id}>{person.name}</option>)}</select></label>
        <label>Priority<select name="priority" defaultValue={ticket.priority}>{config.priorities.map(value => <option key={value}>{value}</option>)}</select></label>
      </div><button className="primary" disabled={busy || !technicians.length}>Save assignment</button>{!technicians.length && <p className="muted">No technician accounts are available.</p>}</form></section>}
    {user.role === 'technician' && techStatus && <section className="panel form-panel"><h2>{techStatus === 'Resolved' ? 'Resolve ticket' : 'Start repair'}</h2><form key={ticket.status} onSubmit={e => submit(e, 'status', true)}>
      <input type="hidden" name="status" value={techStatus}/><label>Work note<textarea name="note" rows={3} required={techStatus === 'Resolved'} minLength={techStatus === 'Resolved' ? 5 : undefined} maxLength={500}/></label>
      {techStatus === 'Resolved' && <PhotoField required/>}<button className="primary" disabled={busy}>{techStatus === 'Resolved' ? 'Mark resolved' : 'Start work'}</button>
    </form></section>}
    {user.role === 'student' && ticket.status === 'Resolved' && <section className="panel form-panel"><h2>Still having this issue?</h2><form onSubmit={e => submit(e, 'reopen')}><label>Reason<textarea name="note" minLength={5} maxLength={500} required rows={3}/></label><button className="secondary" disabled={busy}>Reopen ticket</button></form></section>}
  </div><aside className="panel timeline"><h2>Activity timeline</h2><ol>{[...ticket.history].reverse().map((event, index) => <li key={index}><strong>{event.status}</strong><p>{event.note}</p><small>{event.actor} · {date(event.at)}</small></li>)}</ol></aside></div>;
}

const roleCopy = {
  student: ['Student workspace', 'My requests', 'Report issues and follow the work happening on campus.'],
  admin: ['Admin workspace', 'All requests', 'Triage requests, assign technicians, and monitor repairs.'],
  technician: ['Technician workspace', 'Assigned jobs', 'View your queue and keep students updated as work progresses.'],
};

function Workspace({ session, config, onLogout, theme, toggle }) {
  const { user, token } = session;
  const roomQuery = getRoomCode();
  const [view, setView] = useState(user.role === 'student' && roomQuery ? 'report' : 'overview');
  const [tickets, setTickets] = useState([]);
  const [locations, setLocations] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [priority, setPriority] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [nickname, listTitle, subtitle] = roleCopy[user.role];
  const ticket = tickets.find(item => item._id === selected);
  const prefill = locations.find(item => item.code === roomQuery)?._id;
  const filtered = tickets.filter(item => (!onlyOverdue || overdue(item)) && (!filter || item.status === filter) && (!priority || item.priority === priority) &&
    [item.title, item.category, item.location?.room, item.location?.building, item._id.slice(-6)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function go(next) {
    setError(''); setSuccess(''); setView(next);
    if (next === 'overview' || next === 'tickets') { setFilter(''); setOnlyOverdue(false); setPriority(''); setQuery(''); }
    window.scrollTo(0, 0);
  }
  function handleError(err) { if (err.status === 401) onLogout(); else setError(err.message); }
  async function refresh() {
    setLoading(true); setError('');
    try {
      const [items, places, people] = await Promise.all([
        request('/tickets', token), request('/locations', token),
        user.role === 'admin' ? request('/technicians', token) : Promise.resolve([]),
      ]);
      setTickets(items); setLocations(places); setTechnicians(people);
    } catch (err) { handleError(err); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, [token]);
  async function mutate(path, body, method = 'PATCH') {
    setBusy(true); setError(''); setSuccess('');
    try {
      const item = await request(path, token, { method, body });
      setTickets(previous => method === 'POST' ? [item, ...previous] : previous.map(old => old._id === item._id ? item : old));
      setSelected(item._id); go('detail');
      if (method === 'POST' && roomQuery) history.replaceState(null, '', '/');
      setSuccess(method === 'POST' ? 'Your maintenance report was submitted.' : 'Ticket updated successfully.');
    } catch (err) { handleError(err); }
    finally { setBusy(false); }
  }
  const stats = [
    ['Total requests', tickets.length, ClipboardList, ''],
    user.role === 'admin' ? ['Overdue', tickets.filter(overdue).length, Clock3, 'overdue'] :
      user.role === 'technician' ? ['Assigned', tickets.filter(item => item.status === 'Assigned').length, Clock3, 'Assigned'] :
      ['Awaiting assignment', tickets.filter(item => item.status === 'Reported').length, Clock3, 'Reported'],
    ['In progress', tickets.filter(item => item.status === 'In Progress').length, Wrench, 'In Progress'],
    ['Resolved', tickets.filter(item => item.status === 'Resolved').length, CheckCircle2, 'Resolved'],
  ];
  const nav = [['overview', 'Overview', LayoutDashboard], ['tickets', listTitle, ClipboardList], ['locations', 'Campus locations', MapPin]];
  const heading = { overview: 'Hi, ' + user.name + '.', tickets: listTitle, report: 'Report an issue', locations: 'Campus locations', detail: ticket ? 'Request #' + ticket._id.slice(-6).toUpperCase() : 'Request details' }[view];

  return <div className="workspace">
    <aside className="sidebar"><Brand/><div className="side-descriptor">WORKSPACE</div><nav aria-label="Workspace">{nav.map(([key, label, Icon]) => <button aria-current={view === key ? 'page' : undefined} className={view === key ? 'active' : ''} onClick={() => go(key)} key={key}><Icon size={18}/>{label}</button>)}{user.role === 'student' && <button aria-current={view === 'report' ? 'page' : undefined} className={view === 'report' ? 'active' : ''} onClick={() => go('report')}><Plus size={18}/>Report an issue</button>}</nav>
    <div className="side-account"><span className="avatar">{user.name.split(' ').slice(0, 2).map(word => word[0]).join('')}</span><div><strong>{user.name}</strong><small>{user.role}</small></div><button aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={17}/></button></div></aside>
    <div className="main-area"><header className="topbar"><div><Building2 size={17}/> Campus services <ChevronRight size={14}/> <strong>{nickname}</strong></div><ThemeButton theme={theme} toggle={toggle}/></header>
    <main className="content">
      {view === 'detail' && <button className="text-button back" onClick={() => go('tickets')}><ArrowLeft size={16}/> Back to {listTitle.toLowerCase()}</button>}
      <section className={'page-heading ' + (view === 'overview' ? 'hero' : '')}><div><span className="eyebrow">{view === 'overview' ? nickname : 'Campus maintenance'}</span><h1>{heading}</h1>{view === 'overview' && <p>{subtitle}</p>}</div>{user.role === 'student' && (view === 'overview' || view === 'tickets') && <button className="primary" onClick={() => go('report')}><Plus size={18}/> Report an issue</button>}</section>
      <ErrorMessage message={error}/>{success && <p className="notice success" role="status"><CheckCircle2 size={17}/>{success}</p>}
      {loading && <p className="muted" role="status">Loading workspace…</p>}
      {view === 'overview' && <section className="stats" aria-label="Request totals">{stats.map(([label, count, Icon, status]) => <button className="panel stat" key={label} onClick={() => { go('tickets'); if (status === 'overdue') setOnlyOverdue(true); else setFilter(status); }}><div><span>{label}</span><Icon size={18}/></div><strong>{count}</strong></button>)}</section>}
      {(view === 'overview' || view === 'tickets') && <section className="panel listing"><div className="listing-heading"><div><h2>{view === 'overview' ? 'Recent activity' : listTitle}</h2><p className="muted">{view === 'overview' ? 'Latest maintenance requests in your workspace.' : filtered.length + ' matching requests'}</p></div>
      {view === 'overview' ? <button className="secondary" onClick={() => go('tickets')}>View all <ArrowRight size={15}/></button> : <button className="secondary" disabled={loading} onClick={refresh}>Refresh</button>}</div>
      {view === 'tickets' && <div className="filters"><label className="search"><Search size={17}/><input aria-label="Search requests" placeholder="Search requests…" value={query} onChange={e => setQuery(e.target.value)}/></label><select aria-label="Filter by status" value={filter} onChange={e => setFilter(e.target.value)}><option value="">All statuses</option>{statuses.map(item => <option key={item}>{item}</option>)}</select><select aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}><option value="">All priorities</option>{config.priorities.map(item => <option key={item}>{item}</option>)}</select>{user.role === 'admin' && <button className="secondary" aria-pressed={onlyOverdue} onClick={() => setOnlyOverdue(!onlyOverdue)}>{onlyOverdue ? 'Clear overdue filter' : 'Overdue only'}</button>}</div>}
      <div className="table-wrap"><table><thead><tr><th scope="col">Request</th><th scope="col">Location</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead><tbody>
      {(view === 'overview' ? tickets.slice(0, 5) : filtered).map(item => <tr key={item._id}><td><button className="ticket-link" onClick={() => { setSelected(item._id); go('detail'); }}>{item.title}</button><small>{item.category} · #{item._id.slice(-6).toUpperCase()}</small></td><td>{item.location?.room}<small>{item.location?.building}</small></td><td><span className={'priority ' + slug(item.priority)}>{item.priority}</span></td><td><Status value={item.status}/>{overdue(item) && user.role === 'admin' && <small className="priority urgent">Overdue</small>}</td><td><button className="icon-button row-arrow" aria-label={'Open ' + item.title} onClick={() => { setSelected(item._id); go('detail'); }}><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div>
      {!loading && !(view === 'overview' ? tickets : filtered).length && <div className="empty"><ClipboardList size={26}/><strong>No requests to show</strong><p className="muted">New requests will appear here when available.</p></div>}</section>}
      {view === 'report' && <Report config={config} locations={locations} prefill={prefill} busy={busy} submit={body => { if (!body.get('photo')?.size) body.delete('photo'); mutate('/tickets', body, 'POST'); }}/>}
      {view === 'locations' && <><p className="muted location-help">A room QR opens the report form with the location already selected. Phone scans need a URL accessible from the phone.</p><div className="location-grid">{locations.map(item => <LocationCard key={item._id} item={item}/>)}</div></>}
      {view === 'detail' && (ticket ? <Detail ticket={ticket} user={user} token={token} technicians={technicians} config={config} update={mutate} busy={busy}/> : <div className="panel empty">This request is no longer available.</div>)}
      <footer className="footer"><span>CampusFix</span><span>Campus maintenance portal</span></footer>
    </main></div>
  </div>;
}

function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const [config, setConfig] = useState(null);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [booting, setBooting] = useState(true);
  function toggle() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next); document.documentElement.dataset.theme = next; localStorage.setItem('campusfix-theme', next);
  }
  function exit() { sessionStorage.removeItem('campusfix-token'); setSession(null); }
  function signIn(data) { sessionStorage.setItem('campusfix-token', data.token); setSession(data); }
  async function boot() {
    setBooting(true); setError('');
    try {
      setConfig(await request('/config'));
      const token = sessionStorage.getItem('campusfix-token');
      if (token) {
        try { setSession({ token, user: await request('/me', token) }); }
        catch (err) { if (err.status === 401) exit(); else throw err; }
      }
    } catch (err) { setError(err.message); }
    finally { setBooting(false); }
  }
  useEffect(() => { boot(); }, []);
  if (booting || !config || error) return <main className="boot"><Brand/><p role="status">{booting ? 'Opening CampusFix…' : error || 'Workspace unavailable.'}</p>{!booting && <button className="primary" onClick={boot}>Retry connection</button>}</main>;
  return session ? <Workspace key={session.user.id} session={session} config={config} onLogout={exit} theme={theme} toggle={toggle}/> : <Auth onLogin={signIn} config={config} theme={theme} toggle={toggle}/>;
}
createRoot(document.getElementById('root')).render(<App/>);
