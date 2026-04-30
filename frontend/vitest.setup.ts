import '@testing-library/jest-dom'
import { server } from './__tests__/msw-server'
import { beforeAll, afterAll, afterEach } from 'vitest'
import api from './lib/api'

// In jsdom/Node, Axios relative baseURL stays relative and MSW can't match it.
// Override to absolute so MSW interceptor sees http://localhost/api/proxy/...
api.defaults.baseURL = 'http://localhost/api/proxy'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
