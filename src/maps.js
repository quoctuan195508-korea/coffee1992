import { departments } from './departments.js'

const city = document.querySelector('#city')
const specialty = document.querySelector('#specialty')
const maps = document.querySelector('#maps')
const locate = document.querySelector('#locate')
const consent = document.querySelector('#consent')
const status = document.querySelector('#geo-status')

for (const dept of departments) specialty.add(new Option(dept.name, dept.vi))

function mapURL(place) {
  const url = new URL('https://www.google.com/maps/search/')
  const query = specialty.value ? 'Bệnh viện khoa ' + specialty.value : 'Bệnh viện'
  url.searchParams.set('api', '1')
  url.searchParams.set('query', query + ' ' + place)
  return url.href
}

function updateMap() {
  maps.href = mapURL(city.value)
}
city.onchange = specialty.onchange = updateMap
updateMap()

export function chooseSpecialty(dept) {
  specialty.value = dept?.vi || ''
  updateMap()
  document.querySelector('#nearby').scrollIntoView({ block: 'center' })
  city.focus({ preventScroll: true })
}

const unavailable = () => {
  status.textContent = '위치를 확인하지 못했습니다. 지역을 직접 선택하고 지도에서 검색하세요.'
  locate.disabled = false
}
locate.onclick = () => consent.showModal()
document.querySelector('#deny').onclick = () => consent.close()
document.querySelector('#agree').onclick = () => {
  consent.close()
  if (!navigator.geolocation) return unavailable()
  status.textContent = '현재 위치를 한 번 확인하고 있습니다.'
  locate.disabled = true
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const point = coords.latitude.toFixed(3) + ',' + coords.longitude.toFixed(3)
    locate.disabled = false
    status.textContent = '지역을 변경하면 선택한 지역으로 검색합니다.'
    location.assign(mapURL('near ' + point))
  }, unavailable, { timeout: 9000, maximumAge: 0, enableHighAccuracy: false })
}
