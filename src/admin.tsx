import { useEffect, useState, type FormEvent } from 'react'
import { db, type Contribution } from './db'
import { describe, items } from './catalog'

export function Admin({ rows, refresh }: { rows: Contribution[]; refresh: () => Promise<void> }) {
  const [access, setAccess] = useState<'loading' | 'signed-out' | 'denied' | 'allowed'>('loading')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [selected, setSelected] = useState<Contribution | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!db) return
    const client = db
    let active = true
    let revision = 0
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const request = ++revision
      if (!session) {
        setAccess('signed-out')
        setSelected(null)
        return
      }
      // Run role checks after the auth callback has released the client's lock.
      setTimeout(() => {
        if (!active || request !== revision) return
        void client.rpc('posada_is_organizer').then(({ data, error }) => {
          if (!active || request !== revision) return
          setAccess(!error && data ? 'allowed' : 'denied')
          if (error) setError('No se pudo verificar el permiso de organización.')
        })
      }, 0)
    })
    return () => { active = false; data.subscription.unsubscribe() }
  }, [])

  async function signIn(e: FormEvent) {
    e.preventDefault()
    if (!db || pending) return
    setError('')
    setPending(true)
    try {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) setError('No se pudo iniciar sesión. Revisa tu correo y contraseña.')
      else setPassword('')
    } finally {
      setPending(false)
    }
  }

  async function correct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!db || !selected || pending) return
    const fields = new FormData(e.currentTarget)
    setError('')
    setNotice('')
    setPending(true)
    try {
      const { error } = await db.rpc('posada_correct', {
        p_participant: selected.participant_id,
        p_item: selected.item_id,
        p_name: String(fields.get('name')).trim(),
        p_amount: Number(fields.get('amount')),
      })
      if (error) setError(error.message)
      else {
        setSelected(null)
        await refresh()
        setNotice('Guardaste la corrección.')
      }
    } finally {
      setPending(false)
    }
  }

  return <>
    <div className="section-heading"><h2>Organización</h2><p>Corrige las aportaciones confirmadas.</p></div>
    {error && <p className="status" role="alert">{error}</p>}
    {notice && <p className="status success" role="status">{notice}</p>}
    {!db ? <p className="status">Conecta Supabase para administrar las aportaciones.</p> : <>
      {access === 'loading' && <p role="status">Verificando acceso…</p>}
      {access === 'signed-out' && <form className="admin-form" onSubmit={signIn}>
        <label>Correo de organización<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
        <button className="button primary" type="submit" disabled={pending}>{pending ? 'Entrando…' : 'Iniciar sesión'}</button>
      </form>}
      {access === 'denied' && <p className="status">Esta cuenta no tiene permiso de organización.</p>}
      {access === 'allowed' && <>
        {selected && <form className="admin-form correction" key={selected.item_id + selected.participant_id} onSubmit={correct}>
          <h3>{items.find(item => item.id === selected.item_id)?.name}</h3>
          <label>Nombre del participante<input name="name" maxLength={60} defaultValue={selected.participant_name} required /></label>
          <label>{selected.item_id === 'frutas' ? 'Tandas de 10 frutas' : 'Cantidad'}<input name="amount" type="number" min="0" max={selected.item_id === 'frutas' ? 1 : undefined} defaultValue={selected.amount} required /><small>Ingresa 0 para cancelar esta aportación.</small></label>
          <div className="actions"><button className="button primary" disabled={pending}>Guardar corrección</button><button className="button secondary" type="button" disabled={pending} onClick={() => { setSelected(null); setError('') }}>Cerrar edición</button></div>
        </form>}
        {rows.length ? <ul className="records">
          {rows.map(row => {
            const item = items.find(item => item.id === row.item_id)
            return item && <li key={row.item_id + row.participant_id}><span><strong>{row.participant_name}</strong> · {describe(item, row.amount)}</span><button className="button secondary" type="button" disabled={pending} onClick={() => { setSelected(row); setNotice(''); setError('') }}>Corregir</button></li>
          })}
        </ul> : <p>Todavía no hay aportaciones confirmadas.</p>}
      </>}
      {(access === 'allowed' || access === 'denied') && <button className="button text-button" type="button" onClick={() => {
        setError('')
        setNotice('')
        void db?.auth.signOut({ scope: 'local' }).then(({ error }) => { if (error) setError('No se pudo cerrar la sesión.') })
      }}>Cerrar sesión</button>}
    </>}
  </>
}
