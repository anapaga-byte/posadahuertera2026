import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Copy, Gift, Leaf, ListChecks, LockKeyhole, MapPin, Minus, Plus, Sprout, Users, X } from 'lucide-react'
import { categories, describe, items, previewCapacity, type Item } from './catalog'
import { db, getDeviceKey, type Contribution, type Participant } from './db'
import { Admin } from './admin'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import './style.css'

const event = {
  date: import.meta.env.VITE_EVENT_DATE || 'Sábado 5 de diciembre de 2026',
  time: import.meta.env.VITE_EVENT_TIME || '15:30 a 20:00 h',
  location: import.meta.env.VITE_EVENT_LOCATION || 'Aprox. km 15, carretera Conkal–Chicxulub Puerto',
}
const views = [
  { id: 'lista', label: 'Qué hace falta', icon: Gift },
  { id: 'mis-aportaciones', label: 'Mis aportaciones', icon: ListChecks },
  { id: 'participantes', label: 'Quién lleva qué', icon: Users },
]
const collator = new Intl.Collator('es-MX')
const itemById = new Map(items.map(item => [item.id, item]))
type Editor = { item: Item; amount: number; name: string }
function errorText(error: unknown) {
  return error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Inténtalo de nuevo.'
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }}>
    <header className="dialog-title">
      <h2 id="dialog-title">{title}</h2>
      <button type="button" className="icon-button" aria-label="Cerrar" onClick={close}><X size={21} /></button>
    </header>
    {children}
  </dialog>
}

function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return <progress value={value} max={max || 1} aria-label={label} />
}

function App() {
  const [view, setView] = useState(() => [...views.map(tab => tab.id), 'organizacion'].find(id => '#' + id === window.location.hash) || 'lista')
  const [category, setCategory] = useState(-1)
  const [capacity, setCapacity] = useState(db ? {} as Record<string, number> : previewCapacity)
  const [contributions, setContributions] = useState<Contribution[]>([])
  const [participant, setParticipant] = useState<Participant | null>(null)
  const [identified, setIdentified] = useState(!db)
  const [ready, setReady] = useState(!db)
  const [loadError, setLoadError] = useState('')
  const [identityError, setIdentityError] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const refreshSequence = useRef(0)
  const organizerView = view === 'organizacion'

  const refresh = useCallback(async () => {
    if (!db) return
    const request = ++refreshSequence.current
    const [catalog, rows] = await Promise.all([
      db.from('posada_items').select('id, required'),
      db.from('posada_contributions').select('item_id, participant_id, participant_name, amount'),
    ])
    if (request !== refreshSequence.current) return
    if (catalog.error || rows.error || !items.every(item => catalog.data?.some(row => row.id === item.id))) {
      setLoadError('No pudimos actualizar la lista. Intenta recargarla.')
      return
    }
    setCapacity(Object.fromEntries(catalog.data!.map(row => [row.id, row.required])))
    setContributions(rows.data!)
    setLoadError('')
    setReady(true)
  }, [])

  const identifyDevice = useCallback(async () => {
    if (!db) return
    try {
      const token = getDeviceKey()
      if (token) {
        const { data, error } = await db.rpc('posada_identify', { p_token: token })
        if (error) throw error
        setParticipant(data[0] || null)
      }
      setIdentityError('')
      setIdentified(true)
    } catch {
      setIdentityError('No pudimos recuperar la identificación de este dispositivo.')
    }
  }, [])

  useEffect(() => {
    if (!db) return
    const client = db
    void refresh()
    void identifyDevice()
    const channel = client.channel('posada-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posada_contributions' }, () => { void refresh() })
      .subscribe(status => { if (status === 'SUBSCRIBED') void refresh() })
    const sync = () => { if (document.visibilityState === 'visible') void refresh() }
    const interval = window.setInterval(sync, 20000)
    document.addEventListener('visibilitychange', sync)
    return () => {
      refreshSequence.current++
      clearInterval(interval)
      document.removeEventListener('visibilitychange', sync)
      void client.removeChannel(channel)
    }
  }, [refresh, identifyDevice])

  useEffect(() => {
    const onHash = () => setView([...views.map(tab => tab.id), 'organizacion'].find(id => '#' + id === window.location.hash) || 'lista')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function navigate(id: string, scroll = true) {
    setView(id)
    setNotice('')
    history.pushState(null, '', '#' + id)
    if (scroll) document.getElementById('aportaciones')?.scrollIntoView({ block: 'start' })
  }

  const mine = contributions.filter(row => row.participant_id === participant?.id)
  const personalName = mine[0]?.participant_name || participant?.name
  const totals = new Map<string, number>()
  const groups = new Map<string, { name: string; rows: Contribution[] }>()
  for (const row of contributions) {
    totals.set(row.item_id, (totals.get(row.item_id) || 0) + row.amount)
    const group = groups.get(row.participant_id) || { name: row.participant_name, rows: [] }
    group.rows.push(row)
    groups.set(row.participant_id, group)
  }
  const covered = items.filter(item => capacity[item.id] > 0 && totals.get(item.id) === capacity[item.id]).length
  const required = Object.values(capacity).reduce((sum, value) => sum + value, 0)
  const collected = [...totals.values()].reduce((sum, value) => sum + value, 0)
  const percent = required ? Math.round(collected * 100 / required) : 0

  function openEditor(item: Item) {
    const own = mine.find(row => row.item_id === item.id)
    setNotice('')
    setError('')
    setEditor({ item, amount: own?.amount || 1, name: participant?.name || '' })
  }

  async function save(amount: number) {
    if (!db || !editor || pending) return
    setPending(true)
    setError('')
    try {
      const token = getDeviceKey(true)
      if (!token) throw new Error('Activa el almacenamiento de tu navegador.')
      if (!participant) {
        const { data, error } = await db.rpc('posada_identify', { p_token: token, p_name: editor.name.trim() })
        if (error) throw error
        setParticipant(data[0])
      }
      const { error } = await db.rpc('posada_save', { p_token: token, p_item: editor.item.id, p_amount: amount })
      if (error) throw error
      await refresh()
      setEditor(null)
      if (amount > 0 && view === 'lista') navigate('mis-aportaciones')
      setNotice(amount > 0 ? 'Tu aportación quedó guardada.' : 'Cancelaste tu aportación.')
    } catch (cause) {
      setError(errorText(cause))
      void refresh()
    } finally {
      setPending(false)
    }
  }

  const personalText = mine.length ? [
    `Mis aportaciones para la Posada Huertera — ${personalName}`,
    ...mine.map(row => '• ' + describe(itemById.get(row.item_id)!, row.amount)),
  ].join('\n') : ''

  async function copyPersonal() {
    try {
      await navigator.clipboard.writeText(personalText)
      setNotice('Copiaste tu lista de aportaciones.')
    } catch {
      setNotice('No se pudo copiar. Puedes compartir la lista desde WhatsApp.')
    }
  }

  const ownAmount = editor ? mine.find(row => row.item_id === editor.item.id)?.amount || 0 : 0
  const maxAmount = editor
    ? Math.min(editor.item.id === 'frutas' ? 1 : Infinity, capacity[editor.item.id] - (totals.get(editor.item.id) || 0) + ownAmount)
    : 0

  return <>
    <header className="site-header">
      <div className="wrap header-inner">
        <a className="brand" href="#lista" onClick={e => { e.preventDefault(); navigate('lista', false); window.scrollTo(0, 0) }}>
          <span className="brand-mark"><Sprout size={20} /></span> Posada Huertera
        </a>
        <nav aria-label="Navegación principal">
          {views.map(tab => <a href={'#' + tab.id} key={tab.id} aria-current={view === tab.id ? 'page' : undefined} onClick={e => { e.preventDefault(); navigate(tab.id) }}><tab.icon size={16} />{tab.label}</a>)}
        </nav>
      </div>
    </header>

    <main className="wrap">
      <section className="hero" aria-labelledby="event-title">
        <div className="hero-text">
          <p className="community"><Leaf size={15} /> Red de Agricultura Urbana / Periurbana y Huertos de Mérida</p>
          <h1 id="event-title">Posada <em>Huertera</em></h1>
          <p className="intro">Organicemos juntos lo que vamos a llevar a nuestra posada.</p>
          <ul className="event-info">
            <li><CalendarDays size={17} /><span>{event.date}</span></li>
            <li><Clock3 size={17} /><span>{event.time}</span></li>
            <li><MapPin size={17} /><span>{event.location}</span></li>
          </ul>
          <a className="button primary" href="#lista" onClick={e => { e.preventDefault(); navigate('lista') }}>Ver qué hace falta <ArrowDown size={17} /></a>
        </div>
        <div className="hero-art"><img src="/pinata.webp" alt="Ilustración de una piñata de estrella con guayabas, naranjas y cañas" fetchPriority="high" /></div>
      </section>

      <section className="overall" aria-labelledby="progress-title">
        <div className="overall-icon"><Sprout size={27} /></div>
        <div className="overall-body">
          <h2 id="progress-title">Así vamos</h2>
          <p>{ready ? `${covered} de ${items.length} artículos cubiertos` : 'Cargando las aportaciones…'}</p>
          <Progress value={collected} max={required} label="Avance general de aportaciones" />
        </div>
        <strong>{percent}<small>%</small></strong>
      </section>

      <section id="aportaciones" className="workspace">
        {organizerView ? <Admin rows={contributions} refresh={refresh} /> : <>
          <div className="section-heading">
            <h2>{view === 'lista' ? '¿Qué hace falta?' : views.find(tab => tab.id === view)?.label}</h2>
            <p>{view === 'lista' ? 'Elige un artículo y aparta la cantidad que puedes llevar.' : view === 'mis-aportaciones' ? (participant ? `Tu lista para la posada, ${personalName}.` : 'Aquí verás las aportaciones que hagas desde este dispositivo.') : 'Consulta qué llevará cada persona a la posada.'}</p>
          </div>
          {!db && <p className="status">Vista previa. La lista estará disponible para apartar cuando se conecte Supabase.</p>}
          {loadError && <p className="status" role="alert">{loadError} <button type="button" onClick={() => { void refresh() }}>Reintentar</button></p>}
          {identityError && <p className="status" role="alert">{identityError} <button type="button" onClick={() => { void identifyDevice() }}>Reintentar</button></p>}
          {notice && <p className="status success" role="status"><Check size={17} />{notice}</p>}
          {view === 'lista' && <>
            <div className="actions list-shortcuts">
              <a className="button secondary" href="#participantes" onClick={e => { e.preventDefault(); navigate('participantes') }}><Users size={17} />Ver quién lleva qué</a>
              <a className="button secondary" href="#mis-aportaciones" onClick={e => { e.preventDefault(); navigate('mis-aportaciones') }}><ListChecks size={17} />Ver mi lista</a>
            </div>
            <div className="filters" aria-label="Filtrar por categoría">
              <button type="button" aria-pressed={category === -1} onClick={() => setCategory(-1)}>Todas</button>
              {categories.map((entry, index) => <button type="button" key={entry.name} aria-pressed={category === index} onClick={() => setCategory(index)}><entry.icon size={15} />{entry.name}</button>)}
            </div>
            <div className="categories">
              {categories.map((entry, index) => (category === -1 || category === index) &&
                <section key={entry.name} className="category">
                  <h3><span className={'category-icon ' + entry.tone}><entry.icon size={19} /></span>{entry.name}</h3>
                  <div className="cards">
                    {items.filter(item => item.category === index).map(item => {
                      const goal = capacity[item.id] || 0
                      const total = totals.get(item.id) || 0
                      const remaining = goal - total
                      const complete = ready && goal > 0 && remaining === 0
                      const own = mine.some(row => row.item_id === item.id)
                      const rows = contributions.filter(row => row.item_id === item.id).sort((a, b) => collator.compare(a.participant_name, b.participant_name))
                      return <article className="card" key={item.id}>
                        <div className="card-heading"><h4>{item.name}</h4>{complete && <span className="covered"><Check size={14} />Cubierto</span>}</div>
                        {item.id === 'frutas' && <p className="fruit-note">10 frutas por persona · 60 en total</p>}
                        <div className="card-count"><span>{ready ? `${total} de ${goal}${item.label ? ' ' + item.label : ''}` : 'Cargando…'}</span>{ready && !complete && <strong>{remaining === 1 ? 'Falta 1' : `Faltan ${remaining}`}</strong>}</div>
                        <Progress value={total} max={goal} label={`Avance de ${item.name}`} />
                        {rows.length > 0 && <details className="contributors"><summary><Users size={15} />{rows.length === 1 ? '1 persona aporta' : `${rows.length} personas aportan`}<ChevronDown size={14} /></summary>
                          <ul>{rows.map(row => <li key={row.participant_id}>{row.participant_name} <span>· {item.id === 'frutas' ? '10 frutas' : row.amount}</span></li>)}</ul>
                        </details>}
                        <button className="button card-button" type="button" disabled={!db || !ready || !identified || !!loadError || (complete && !own)} onClick={() => openEditor(item)} aria-label={`${own ? 'Editar mi aportación de' : 'Yo lo traigo:'} ${item.name}`}>
                          {own ? 'Editar mi aportación' : complete ? 'Cubierto' : 'Yo lo traigo'}{complete && !own ? <Check size={16} /> : own ? null : <Plus size={17} />}
                        </button>
                      </article>
                    })}
                  </div>
                </section>)}
            </div>
          </>}
          {view === 'mis-aportaciones' && (mine.length > 0 ? <>
            <ul className="records">
              {mine.map(row => <li key={row.item_id}><strong>{describe(itemById.get(row.item_id)!, row.amount)}</strong><button type="button" className="button secondary" onClick={() => openEditor(itemById.get(row.item_id)!)}>Editar</button></li>)}
            </ul>
            <div className="actions"><a className="button secondary" href="#lista" onClick={e => { e.preventDefault(); navigate('lista') }}><Plus size={17} />Apartar otro artículo</a><button type="button" className="button secondary" onClick={copyPersonal}><Copy size={17} />Copiar mi lista</button><a className="button primary" href={'https://wa.me/?text=' + encodeURIComponent(personalText)} target="_blank" rel="noreferrer">Compartir por WhatsApp <ArrowUpRight size={17} /></a></div>
          </> : <div className="empty"><ListChecks size={28} /><p>{ready ? 'Todavía no tienes aportaciones.' : 'Cargando tus aportaciones…'}</p><button className="button secondary" type="button" onClick={() => navigate('lista')}>Ver qué hace falta</button></div>)}
          {view === 'participantes' && (groups.size ? <ul className="records compact">
            {[...groups.entries()].sort(([, a], [, b]) => collator.compare(a.name, b.name)).map(([id, group]) => <li key={id}>
              <p><strong>{group.name}</strong> ({group.rows.map(row => describe(itemById.get(row.item_id)!, row.amount)).join(', ')})</p>
            </li>)}
          </ul> : <div className="empty"><Users size={28} /><p>{ready ? 'Todavía no hay aportaciones confirmadas.' : 'Cargando participantes…'}</p></div>)}
        </>}
      </section>
    </main>
    <footer className="site-footer"><div className="wrap"><span><Sprout size={17} /> Posada Huertera 2026</span><a href="#organizacion" onClick={e => { e.preventDefault(); navigate('organizacion') }}><LockKeyhole size={15} /> Organización</a></div></footer>

    {editor && <Dialog title={ownAmount ? 'Editar aportación' : 'Yo lo traigo'} close={() => { if (!pending) setEditor(null) }}>
      <p className="dialog-item">{editor.item.name}</p>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (editor.amount <= maxAmount) void save(editor.amount) }}>
        {!participant && <label>Tu nombre<input required maxLength={60} autoComplete="name" value={editor.name} onChange={e => setEditor({ ...editor, name: e.target.value })} /><small>Tu nombre aparecerá junto a lo que lleves. Lo recordaremos en este dispositivo.</small></label>}
        {editor.item.id === 'frutas' ? <p><strong>10 frutas</strong> por persona</p> : <div className="quantity-row"><strong>Cantidad</strong><div className="stepper">
          <button type="button" aria-label="Disminuir cantidad" disabled={editor.amount <= 1 || pending} onClick={() => setEditor({ ...editor, amount: editor.amount - 1 })}><Minus size={17} /></button>
          <output aria-live="polite">{editor.amount}</output>
          <button type="button" aria-label="Aumentar cantidad" disabled={editor.amount >= maxAmount || pending} onClick={() => setEditor({ ...editor, amount: editor.amount + 1 })}><Plus size={17} /></button>
        </div></div>}
        {maxAmount < editor.amount && <p role="status">Disponibilidad actual para ti: {maxAmount}.</p>}
        {error && <p className="status" role="alert">{error}</p>}
        <button className="button primary full" type="submit" disabled={pending || editor.amount > maxAmount || (!participant && !editor.name.trim())}>{pending ? 'Guardando…' : 'Confirmar aportación'}</button>
        {ownAmount > 0 && <button className="button text-button full" type="button" disabled={pending} onClick={() => { void save(0) }}>Cancelar mi aportación</button>}
      </form>
    </Dialog>}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
