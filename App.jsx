import { useEffect, useState } from 'react'
import { Routes, Route, Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from './api'
import { useStore } from './store'

function useData(path) {
  const [s, set] = useState({ loading: true })
  useEffect(() => {
    let live = true
    set({ loading: true })
    api(path).then(r => live && set({ data: r.data }), e => live && set({ error: e.message }))
    return () => { live = false }
  }, [path])
  return s
}
const State = ({ s }) => s.loading ? <p>Loading…</p> : s.error ? <p>{s.error}. Refresh to try again.</p> : null

function Card({ p }) {
  const { addToCart, toggleWish, wishlist } = useStore()
  const liked = wishlist.some(w => w._id === p._id)
  return <article className="card">
    <Link to={`/products/${p._id}`}><img src={p.imageCover} alt={p.title} loading="lazy" /><h3>{p.title}</h3></Link>
    <p>★ {p.ratingsAverage} <b>{p.priceAfterDiscount || p.price} EGP</b> <p>★ {p.ratingsAverage} <b>{p.priceAfterDiscount || p.price} EGP</b> {p.priceAfterDiscount > 0 && <s>{p.price}</s>}</p> {p.priceAfterDiscount > 0 && <s>{p.price}</s>}</p>
    <div className="row"><button onClick={() => addToCart(p._id)}>Add to cart</button>
    <button className="ghost" aria-label="Wishlist" aria-pressed={liked} onClick={() => toggleWish(p._id)}>{liked ? '♥' : '♡'}</button></div>
  </article>
}
const Grid = ({ items }) => items.length ? <div className="grid">{items.map(p => <Card key={p._id} p={p} />)}</div> : <p>Nothing here yet. <Link to="/products">Browse products</Link></p>

function Home() {
  const s = useData('/v1/products?limit=12'), c = useData('/v1/categories')
  return <>
    <section className="hero"><h1>Everything for the house, delivered across Cairo</h1><Link className="btn" to="/products">Shop all products</Link></section>
    <h2>Categories</h2><State s={c} />
    <div className="chips">{c.data?.map(x => <Link key={x._id} to={`/products?category=${x._id}`}>{x.name}</Link>)}</div>
    <h2>Featured</h2><State s={s} />{s.data && <Grid items={s.data} />}
  </>
}
function Products() {
  const [q, setQ] = useSearchParams()
  const cat = q.get('category'), brand = q.get('brand'), page = Number(q.get('page') || 1), sort = q.get('sort') || ''
  const [term, setTerm] = useState('')
  const s = useData(`/v1/products?limit=20&page=${page}${cat ? `&category[in]=${cat}` : ''}${brand ? `&brand=${brand}` : ''}${sort ? `&sort=${sort}` : ''}`)
  const update = (k, v) => { const n = new URLSearchParams(q); n.set(k, v); if (k !== 'page') n.delete('page'); setQ(n) }
  return <>
    <h1>Shop</h1>
    <div className="row">
      <input placeholder="Search this page" value={term} onChange={e => setTerm(e.target.value)} />
      <select value={sort} onChange={e => update('sort', e.target.value)}><option value="">Default order</option><option value="price">Price: low to high</option><option value="-price">Price: high to low</option><option value="-ratingsAverage">Top rated</option></select>
    </div>
    <State s={s} />{s.data && <Grid items={s.data.filter(p => p.title.toLowerCase().includes(term.toLowerCase()))} />}
    <div className="row"><button disabled={page === 1} onClick={() => update('page', page - 1)}>Previous</button><span>Page {page}</span><button disabled={!s.data || s.data.length < 20} onClick={() => update('page', page + 1)}>Next</button></div>
  </>
}
function BackButton() {
  const nav = useNavigate()
  const goBack = () => window.history.state?.idx > 0 ? nav(-1) : nav('/products')
  return <button className="ghost" onClick={goBack}>← Back</button>
}
function Details() {
  const { id } = useParams(), s = useData(`/v1/products/${id}`), { addToCart, toggleWish } = useStore()
  const p = s.data
  if (!p) return <State s={s} />
  return <div className="split"><img src={p.imageCover} alt={p.title} /><div> <BackButton /><h1>{p.title}</h1> <h1>{p.title}</h1><p>{p.description}</p><h2>{p.priceAfterDiscount || p.price} EGP</h2>
    <div className="row"><button onClick={() => addToCart(p._id)}>Add to cart</button><button className="ghost" onClick={() => toggleWish(p._id)}>Save to wishlist</button></div></div></div>
}
function Listing({ type }) {
  const s = useData(`/v1/${type}`), key = type === 'brands' ? 'brand' : 'category'
  return <><h1>{type === 'brands' ? 'Brands' : 'Categories'}</h1><State s={s} />
    <div className="grid">{s.data?.map(x => <Link className="card" key={x._id} to={`/products?${key}=${x._id}`}><img src={x.image} alt="" /><h3>{x.name}</h3></Link>)}</div></>
}
  function Cart() {
  const { token, cart, setQty, clearCart, setCart, run } = useStore(), nav = useNavigate()
  const items = cart?.data?.products || []
  const money = n => `${n.toLocaleString('en-US')} EGP`
  const order = e => {
    e.preventDefault()
    const shippingAddress = Object.fromEntries(new FormData(e.target))
    run(async () => {
      await api(`/v2/orders/${cart.cartId}`, { method: 'POST', body: { shippingAddress } })
      setCart(null); nav('/')
    }, 'Order placed')
  }
  if (!token) return <p><Link to="/login">Sign in</Link> to see your cart.</p>
  if (!items.length) return <Grid items={[]} />
  return <>
    <h1>Shopping cart</h1>
    <p>You have {cart.numOfCartItems} items in your cart</p>
    <div className="cart">
      <div>
        {items.map(i => <div className="item" key={i._id}>
          <img src={i.product.imageCover} alt="" />
          <div className="info">
            <h3>{i.product.title}</h3>
            <span className="tag">{i.product.category?.name}</span>
            <p><b>{money(i.price)}</b></p>
            <div className="row">
              <button aria-label="Less" disabled={i.count === 1} onClick={() => setQty(i.product._id, i.count - 1)}>−</button>
              {i.count}
              <button aria-label="More" onClick={() => setQty(i.product._id, i.count + 1)}>+</button>
            </div>
          </div>
          <div className="row">
            <span>Total <b>{money(i.price * i.count)}</b></span>
            <button className="ghost" aria-label="Remove" onClick={() => setQty(i.product._id, 0)}>🗑</button>
          </div>
        </div>)}
        <button className="ghost" onClick={clearCart}>Clear cart</button>
      </div>
      <aside className="summary">
        <h2>Order summary</h2>
        <p>Subtotal <b>{money(cart.data.totalCartPrice)}</b></p>
        <p>Shipping <span>Calculated at checkout</span></p>
        <p>Estimated total <b>{money(cart.data.totalCartPrice)}</b></p>
        <form onSubmit={order}>
          <input name="details" placeholder="Address" required />
          <input name="phone" placeholder="Phone" required />
          <input name="city" placeholder="City" required />
          <button>Place order (cash)</button>
        </form>
      </aside>
    </div>
  </>
}
function Wishlist() {
  const { wishlist } = useStore()
  return <><h1>Wishlist</h1><Grid items={wishlist} /></>
}
function Auth({ register }) {
  const { login, notify } = useStore(), nav = useNavigate(), [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setBusy(true)
    try {
      const r = await api(`/v1/auth/${register ? 'signup' : 'signin'}`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })
      login(r.token); nav('/')
    } catch (err) { notify(err.message) }
    setBusy(false)
  }
  const F = (name, label, type = 'text') => <input key={name} name={name} placeholder={label} type={type} required />
  return <form onSubmit={submit}><h1>{register ? 'Create account' : 'Sign in'}</h1>
    {register && F('name', 'Name')}{F('email', 'Email', 'email')}{F('password', 'Password', 'password')}
    {register && F('rePassword', 'Repeat password', 'password')}{register && F('phone', 'Egyptian phone, e.g. 010…')}
    <button disabled={busy}>{register ? 'Create account' : 'Sign in'}</button>
    <Link to={register ? '/login' : '/register'}>{register ? 'I have an account' : 'Create an account'}</Link></form>
}
export default function App() {
  const { token, logout, cart, wishlist, toast } = useStore()
  return <>
    <header><Link className="logo" to="/">Nile Basket</Link><nav>
      <Link to="/products">Shop</Link><Link to="/categories">Categories</Link><Link to="/brands">Brands</Link>
      <Link to="/wishlist">Wishlist ({wishlist.length})</Link><Link to="/cart">Cart ({cart?.numOfCartItems || 0})</Link>
      {token ? <button onClick={logout}>Sign out</button> : <Link to="/login">Sign in</Link>}
    </nav></header>
    <main><Routes>
      <Route path="/" element={<Home />} /><Route path="/products" element={<Products />} />
      <Route path="/products/:id" element={<Details />} />
      <Route path="/categories" element={<Listing key="c" type="categories" />} /><Route path="/brands" element={<Listing key="b" type="brands" />} />
      <Route path="/cart" element={<Cart />} /><Route path="/wishlist" element={<Wishlist />} />
      <Route path="/login" element={<Auth key="l" />} /><Route path="/register" element={<Auth key="r" register />} />
      <Route path="*" element={<p>Page not found. <Link to="/">Go home</Link></p>} />
    </Routes></main>
    <footer>Nile Basket, a student project</footer>
    {toast && <div className="toast" role="status">{toast}</div>}
  </>
}
