import { describe, expect, it } from 'vitest'
import { emulatorAt } from './firebaseProject'

describe('an emulator address', () => {
  it('is a host and a port', () => {
    expect(emulatorAt('127.0.0.1:8080')).toEqual({ host: '127.0.0.1', port: 8080 })
    expect(emulatorAt('localhost:9099')).toEqual({ host: 'localhost', port: 9099 })
  })

  it('is nothing without a host, without a port, or with a port that is not one', () => {
    expect(emulatorAt('8080')).toBeNull()
    expect(emulatorAt(':8080')).toBeNull()
    expect(emulatorAt('localhost:')).toBeNull()
    expect(emulatorAt('localhost:http')).toBeNull()
    expect(emulatorAt('localhost:70000')).toBeNull()
  })
})
