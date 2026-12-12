// 易盾 checkToken source selection and token cache.
//
// Endpoint modules declare a default mode via createOption(query, crypto, mode);
// callers may override it with ?anticheat=... . `none` injects nothing at all,
// `fixed` requires ?checkToken=<token>.
const crypto = require('crypto')
const web = require('./web')
const android = require('./android')

const MODES = Object.freeze({
  NONE: 'none',
  WEB: 'web',
  ANDROID: 'android',
  RANDOM: 'random',
  FIXED: 'fixed',
})
const VALID_MODES = new Set(Object.values(MODES))

// Presence-only endpoints should see a stable value, not a new one per request.
const RANDOM_PLACEHOLDER = crypto.randomBytes(32).toString('hex')

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  error.body = { code: status, msg: message }
  return error
}

function resolveMode(endpointMode, query = {}) {
  const requested = query.anticheat
  const mode =
    requested === undefined || requested === null || requested === ''
      ? endpointMode || MODES.NONE
      : String(requested)

  if (!VALID_MODES.has(mode)) {
    throw httpError(400, `unknown anticheat mode: ${mode}`)
  }
  if (mode === MODES.FIXED) {
    const token = query.checkToken
    if (typeof token !== 'string' || !token) {
      throw httpError(400, 'anticheat=fixed requires checkToken')
    }
  }
  return mode
}

async function getToken(mode, checkToken) {
  switch (mode) {
    case MODES.NONE:
      return ''
    case MODES.FIXED:
      if (typeof checkToken !== 'string' || !checkToken) {
        throw httpError(400, 'anticheat=fixed requires checkToken')
      }
      return checkToken
    case MODES.RANDOM:
      return RANDOM_PLACEHOLDER
    case MODES.WEB:
      try {
        return web.buildWebToken(await web.getWebD())
      } catch (error) {
        throw httpError(502, `anticheat web token: ${error.message || error}`)
      }
    case MODES.ANDROID:
      try {
        return android.buildAndroidToken(await android.getAndroidDt())
      } catch (error) {
        throw httpError(
          502,
          `anticheat android token: ${error.message || error}`,
        )
      }
    default:
      throw httpError(400, `unknown anticheat mode: ${mode}`)
  }
}

module.exports = {
  MODES,
  VALID_MODES,
  RANDOM_PLACEHOLDER,
  resolveMode,
  getToken,
  httpError,
  web,
  android,
}
