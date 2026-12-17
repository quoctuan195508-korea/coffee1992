export const normalize = value => value.replace(/[\s.,!?·/]+/g, '')

// These terms prioritize a warning and cannot rule out emergencies.
const redFlags = [
  /bấttỉnh|khóthở|khôngthở|chảymáunhiều|đauđầudữdội|liệtnửangười/i,
  /숨(을)?못쉬|숨(이)?안쉬|의식소실|피가계속나|갑작스러운심한|갑자기.{0,6}(팔|다리).{0,5}힘이없/,
  /호흡곤란|숨(이|을)?(쉬기(가)?(힘|어렵|어려)|안쉬|막|못쉬|쉴수없|가빠)|호흡(이)?(어렵|힘|없)|숨쉬지못/,
  /의식(이|을)?(소실|불명|없|잃)|정신(이|을)?(잃|없)|기절|쓰러졌|심정지/,
  /가슴(이)?(통증|아프|아파|답답)|흉통|심한출혈|과다출혈|피(가)?(안멈|멈추지않|많이|너무많)|출혈(이)?(멈추지않|안멈|심)|대량출혈/,
  /마비|말(이)?어눌|경련|발작|갑자기.{0,10}(안보|시력|힘이빠|심한|심하게|머리|두통)|극심|심한(복통|두통|통증|부상|외상)|심각한부상/,
  /(배|머리)가(너무|심하게)아|교통사고|응급상황|^중상$|중상을|살려주세요/,
]
export const isUrgent = value => redFlags.some(pattern => pattern.test(normalize(value)))

const pain = '(?:이|가|을|를)?(?:너무|계속|조금)?(?:아프|아파|아픔|아팠|쑤|통증)'
const hurts = part => new RegExp(part + pain)
const expressions = [
  [/몸살|온몸(이)?(쑤|아|욱신)|몸(이)?으슬으슬|전신(이)?(아프|아파)|근육통|nhứcmỏi/, '몸살', '온몸이 쑤시고 아파요.', 'Tôi bị đau nhức khắp người.'],
  [/속(이|가)?(너무|좀|계속)?(안좋|좋지않|불편|울렁|메스)|메스꺼|토할것같|구역질|buồnnôn/, '속불편', '속이 불편해요.', 'Tôi thấy khó chịu ở bụng.'],
  [/감기|기침|콜록/, '기침', '기침이 나요.', 'Tôi bị ho.'],
  [/콧물|코가?막/, '코막힘', '코가 불편해요.', 'Tôi thấy khó chịu ở mũi.'],
  [/피부에뭐|두드러기|발진/, '발진', '피부에 발진이 생겼어요.', 'Tôi bị phát ban.'],
  [/손이?저|발이?저|손발이?저/, '손발저림', '저린 느낌이 있어요.', 'Tôi có cảm giác tê.'],
  [/무릎(이)?(아|쑤|시큰)/, '무릎', '무릎이 아파요.', 'Tôi bị đau đầu gối.'],
  [/소변.{0,4}(아프|아파|따가)|오줌.{0,4}아/, '배뇨통', '소변을 볼 때 아파요.', 'Tôi bị đau khi đi tiểu.'],
  [/다리(를)?다[쳤치]|다리부상/, '외상', '다리를 다쳤어요.', 'Tôi bị thương ở chân.'],
  [/발목(을)?(접질|삐|다쳤)/, '발목', '발목을 다쳤어요.', 'Tôi bị thương ở cổ chân.'],
  [hurts('다리'), '다리', '다리가 아파요.', 'Tôi bị đau chân.'],
  [hurts('(?:배|복부)'), '복통', '배가 아파요.', 'Tôi bị đau bụng.'],
  [hurts('머리'), '두통', '머리가 아파요.', 'Tôi bị đau đầu.'],
  [hurts('(?:(?<![가-힣])이|이빨|치아|어금니)'), '치통', '이가 아파요.', 'Tôi bị đau răng.'],
  [hurts('잇몸'), '잇몸', '잇몸이 아파요.', 'Tôi bị đau lợi.'],
  [hurts('허리'), '허리', '허리가 아파요.', 'Tôi bị đau lưng.'],
  [hurts('눈'), '눈통증', '눈이 아파요.', 'Tôi bị đau mắt.'],
  [hurts('귀'), '귀통증', '귀가 아파요.', 'Tôi bị đau tai.'],
  [hurts('(?<![손발])목'), '인후통', '목이 아파요.', 'Tôi bị đau họng.'],
  [/열(이)?(나|나요|납니다|났)|고열/, '발열', '열이 나요.', 'Tôi bị sốt.'],
  [/어지러|어지럽|현기증/, '어지럼', '어지러워요.', 'Tôi bị chóng mặt.'],
  [/가려워|가렵/, '가려움', '피부가 가려워요.', 'Tôi bị ngứa da.'],
  [/소화가?안|더부룩/, '소화불량', '소화가 잘 안 돼요.', 'Tôi bị khó tiêu.'],
  [/설사/, '설사', '설사를 해요.', 'Tôi bị tiêu chảy.'],
  [/골절|뼈가?부러/, '골절', '뼈가 다쳤는지 확인해 주세요.', 'Xin kiểm tra xem xương của tôi có bị tổn thương không.'],
]

export function searchDepartments(departments, value) {
  const query = normalize(value.toLowerCase())
    .replace(/đaubụng/g, '복통').replace(/đauđầugối/g, '무릎이아파')
    .replace(/đauđầu/g, '두통').replace(/đaurăng/g, '치통')
    .replace(/chóngmặt/g, '어지럼').replace(/bịsốt/g, '발열')
    .replace(/^(저는|제가|저|오늘|어제부터)(지금)?/, '')
  const exact = departments.find(d => d.name === query)
  if (!query || exact) return { matches: exact ? [exact] : departments, phrases: [] }
  const hits = expressions.filter(([pattern, tag]) => pattern.test(query) || query.includes(tag))
  const terms = [query, ...hits.map(hit => hit[1])]
  const matches = departments.filter(d => {
    const keys = [normalize(d.vi.toLowerCase()), d.name, ...d.symptoms.split(' · '), ...d.terms.split(' ')].map(normalize)
    return keys.some(key => terms.some(term => key.includes(term) || term.includes(key)))
  })
  return { matches, phrases: hits.map(hit => hit.slice(2)) }
}
