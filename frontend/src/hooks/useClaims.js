import { useState, useEffect, useCallback } from 'react'
import { claimsApi } from '../services/api'
import { toast } from 'react-toastify'

export function useMyClaims(page = 1) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await claimsApi.myClaims(page)
      setData(res.data)
    } catch (e) {
      toast.error('Failed to load claims')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { fetch() }, [fetch])
  return { data, loading, refresh: fetch }
}

export function useAllClaims(params = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await claimsApi.allClaims(params)
      setData(res.data)
    } catch {
      toast.error('Failed to load claims')
    } finally {
      setLoading(false)
    }
  }, [JSON.stringify(params)])

  useEffect(() => { fetch() }, [fetch])
  return { data, loading, refresh: fetch }
}

export function useClaim(id) {
  const [claim, setClaim] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const res = await claimsApi.getById(id)
      setClaim(res.data)
    } catch {
      toast.error('Failed to load claim')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetch() }, [fetch])
  return { claim, loading, refresh: fetch }
}
