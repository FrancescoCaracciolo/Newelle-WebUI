import axios from 'axios'
import { useConnectionStore } from '../stores/connection'

let client = axios.create()
let configuredBaseURL = ''

export function configureClient(baseURL, apiKey) {
  configuredBaseURL = (baseURL || '').replace(/\/$/, '')
  client = axios.create({
    baseURL: configuredBaseURL,
  })
  if (apiKey) {
    client.interceptors.request.use((config) => {
      config.headers.Authorization = `Bearer ${apiKey}`
      return config
    })
  }
  client.interceptors.response.use(
    (res) => res,
    (err) => {
      if (err.response?.status === 401) {
        const connection = useConnectionStore()
        connection.connected = false
        connection.error = 'Authentication failed'
      }
      return Promise.reject(err)
    }
  )
}

export function getClientBaseURL() {
  return configuredBaseURL
}

export function getClientApiKey() {
  return localStorage.getItem('newelle_api_key') || ''
}

export default function getClient() {
  return client
}
