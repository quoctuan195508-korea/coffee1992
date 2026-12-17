import test from 'node:test'
import assert from 'node:assert/strict'
import { departments } from '../src/departments.js'
import { isUrgent, searchDepartments } from '../src/search.js'

for (const [query, expected] of [
  ['저는 몸살인데 어떻게 해야 할까요?', ['내과']],
  ['어제부터 배가 아파요.', ['내과', '소화기내과', '외과']],
  ['Tôi bị đau bụng.', ['내과', '소화기내과', '외과']],
  ['머리가 아파요', ['내과', '신경과']],
  ['속이 안 좋아요', ['내과', '소화기내과']],
  ['다리를 다쳤어요', ['정형외과', '외과']],
  ['이가 아파요', ['치과']],
]) {
  test(query, () => {
    const { matches, phrases } = searchDepartments(departments, query)
    assert.deepEqual(matches.map(d => d.name), expected)
    assert(phrases.length > 0)
  })
}

test('진료과명으로 검색하면 해당 진료과 정보 표시', () => {
  for (const dept of departments) {
    assert.deepEqual(searchDepartments(departments,dept.name).matches, [dept])
    assert(dept.phrases.length && dept.prompt && dept.vi)
  }
})

test('위급한 표현은 일반 검색과 AI 요청보다 우선', () => {
  for (const query of ['의식 소실', '호흡곤란','숨을 쉴 수 없어요', '심한 출혈','갑작스러운 심한 두통','마비','Tôi bị khó thở']) {
    assert(isUrgent(query),query)
  }
})
