import { createContext, useContext, useEffect, useState } from 'react'
import { api, CART } from './api'
const Ctx = createContext()
export const useStore = () => useContext(Ctx)
export function StoreProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [cart, setCart] = useState(null)
  const [wishlist, setWishlist] = useState([])
  const [toast, setToast] = useState('')
  const notify = m => { setToast(m); setTimeout(() => setToast(''), 2500) }
  const run = async (fn, ok) => {
    if (!localStorage.getItem('token')) return notify('Sign in first')
    try { await fn(); ok && notify(ok) } catch (e) { notify(e.message) }
  }
  const loadCart = async () => setCart(await api(CART))
  const loadWishlist = async () => setWishlist((await api('/v1/wishlist')).data)
  useEffect(() => {
    if (!token) { setCart(null); setWishlist([]); return }
    loadCart().catch(() => setCart(null))
    loadWishlist().catch(() => {})
  }, [token])
  const value = {
    token, cart, setCart, wishlist, toast, notify, run, loadCart,
    login: t => { localStorage.setItem('token', t); setToken(t) },
    logout: () => { localStorage.removeItem('token'); setToken(null) },
    addToCart: id => run(async () => { await api(CART, { method: 'POST', body: { productId: id } }); await loadCart() }, 'Added to cart'),
    setQty: (id, count) => run(async () => setCart(await api(`${CART}/${id}`, count < 1 ? { method: 'DELETE' } : { method: 'PUT', body: { count } }))),
    clearCart: () => run(async () => { await api(CART, { method: 'DELETE' }); setCart(null) }, 'Cart cleared'),
    toggleWish: id => run(async () => {
      const has = wishlist.some(p => p._id === id)
      await api(has ? `/v1/wishlist/${id}` : '/v1/wishlist', has ? { method: 'DELETE' } : { method: 'POST', body: { productId: id } })
      await loadWishlist()
    }, 'Wishlist updated')
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
