// Someone with "Fill in the weather" on opens today's Journal page: MET Norway's answer becomes one of the five skies.
// Every code MET Norway sends lands on a sky (none is lost to "Not said"), and the day and night endings never change it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forecastSky, metSky } from '../src/main/met-sky.ts'
import { zoneSpot } from '../src/main/zone-spot.ts'

const CODES = ['clearsky', 'cloudy', 'fair', 'fog', 'heavyrain', 'heavyrainandthunder', 'heavyrainshowers', 'heavyrainshowersandthunder',
  'heavysleet', 'heavysleetandthunder', 'heavysleetshowers', 'heavysleetshowersandthunder', 'heavysnow', 'heavysnowandthunder',
  'heavysnowshowers', 'heavysnowshowersandthunder', 'lightrain', 'lightrainandthunder', 'lightrainshowers', 'lightrainshowersandthunder',
  'lightsleet', 'lightsleetandthunder', 'lightsleetshowers', 'lightsnow', 'lightsnowandthunder', 'lightsnowshowers',
  'lightssleetshowersandthunder', 'lightssnowshowersandthunder', 'partlycloudy', 'rain', 'rainandthunder', 'rainshowers',
  'rainshowersandthunder', 'sleet', 'sleetandthunder', 'sleetshowers', 'sleetshowersandthunder', 'snow', 'snowandthunder',
  'snowshowers', 'snowshowersandthunder']

test('every MET Norway symbol reads as one of the five skies, the same by day, night and polar twilight', () => {
  for (const code of CODES) {
    const sky = metSky(code)
    assert.ok(sky, `${code} has no sky`)
    for (const end of ['_day', '_night', '_polartwilight']) assert.equal(metSky(code + end), sky, code + end)
  }
  assert.deepEqual(['clearsky_day', 'fair_night', 'partlycloudy_day', 'cloudy', 'fog', 'lightsleetshowers_day', 'rainshowers_night', 'heavysnow', 'lightssnowshowersandthunder_day'].map(metSky),
    ['sun', 'sun', 'cloud', 'cloud', 'cloud', 'rain', 'rain', 'snow', 'storm'])
  assert.equal(metSky('something new'), null)
})

test('the hour ahead is read from the answer, the next six hours when the hour has none', () => {
  const answer = (one?: string, six?: string): unknown => ({ properties: { timeseries: [{ data: {
    ...(one ? { next_1_hours: { summary: { symbol_code: one } } } : {}), ...(six ? { next_6_hours: { summary: { symbol_code: six } } } : {}) } }] } })
  assert.equal(forecastSky(answer('lightrain_day', 'clearsky_day')), 'rain')
  assert.equal(forecastSky(answer(undefined, 'snow')), 'snow')
  assert.equal(forecastSky({ properties: { timeseries: [] } }), null)
  assert.equal(forecastSky(null), null)
})

// Someone who never turned on "Where you wrote it" (or is on Linux): their time zone's main city is asked instead, to two
// places, and older names for a zone still find it. UTC, an Etc zone or a name the table lacks gives no weather at all.
test('the time zone gives its main city to two places; UTC and unknown zones give none', () => {
  assert.deepEqual(zoneSpot('Europe/London'), { lat: '51.51', lon: '-0.13' })
  assert.deepEqual(zoneSpot('Africa/Johannesburg'), { lat: '-26.25', lon: '28.00' })
  assert.deepEqual(zoneSpot('Asia/Calcutta'), zoneSpot('Asia/Kolkata'))
  assert.deepEqual(zoneSpot('US/Eastern'), zoneSpot('America/New_York'))
  for (const none of ['UTC', 'Etc/UTC', 'Etc/GMT+2', 'Mars/Olympus', '', undefined, 'toString'])
    assert.equal(zoneSpot(none), null, String(none))
  // Every zone this computer can be set to that has a city is in the table, so nobody is left without weather by a gap in it.
  for (const zone of Intl.supportedValuesOf('timeZone').filter((one) => one.includes('/') && !one.startsWith('Etc/')))
    assert.match(`${zoneSpot(zone)?.lat},${zoneSpot(zone)?.lon}`, /^-?\d+\.\d\d,-?\d+\.\d\d$/, zone)
})
