import { chooseSpecialty } from './maps.js'
import { emergencyPhrase, phraseRow } from './phrases.js'
import './style.css'
import { departments } from './departments.js'
import { isUrgent, normalize, searchDepartments } from './search.js'
import {
  createElement, createIcons, PhoneCall, MessagesSquare, ArrowRight, Hospital,
  Languages, RotateCcw, Send, CircleHelp, Search, X, MapPin, Siren, LocateFixed, House, ExternalLink,
} from 'lucide'

createIcons({ icons: {
  PhoneCall, MessagesSquare, ArrowRight, Hospital,
  Languages, RotateCcw, Send, CircleHelp, Search, X, MapPin, Siren, LocateFixed, House, ExternalLink,
} })

const chat = document.querySelector('#chat')
const form = chat.querySelector('form')
const input = chat.querySelector('textarea')
const send = document.querySelector('#send')
const intro = document.querySelector('#intro')
const log = document.querySelector('#log')
const status = chat.querySelector('b')
const messages = []
let pending = null
const failureMessage = '현재 AI 상담 연결이 원활하지 않습니다. 아래의 진료과별 안내와 의료 표현을 이용해 주세요. 응급 상황인 경우 AI 답변을 기다리지 말고 즉시 응급 의료기관에 연락해 주세요.'

function openChat(prompt) {
  if (!chat.open) chat.showModal()
  if (prompt && !pending) input.value = prompt
  updateForm()
  if (!pending) input.focus({ preventScroll: true })
  if (prompt && !pending) input.setSelectionRange(input.value.length, input.value.length)
}
for (const trigger of document.querySelectorAll('#floating, a[href="#chat"]')) {
  trigger.onclick = event => {
    event.preventDefault()
    openChat()
  }
}
document.querySelector('#hide-chat').onclick = () => chat.close()

function updateForm() {
  input.readOnly = Boolean(pending)
  send.disabled = Boolean(pending) || !input.value.trim()
  chat.classList.toggle('pending', Boolean(pending))
  log.setAttribute('aria-busy', String(Boolean(pending)))
}

function show(role, text) {
  const line = document.createElement('div')
  line.className = role
  line.textContent = text
  log.append(line)
  log.scrollTop = log.scrollHeight
  return line
}

function actionButton(text, handler) {
  const button = document.createElement('button')
  button.textContent = text
  button.onclick = handler
  return button
}

function showFallback(content, dept) {
  const block = document.createElement('section')
  block.className = 'fallback'
  const error = document.createElement('p')
  error.textContent = failureMessage
  block.append(error)
  const info = searchDepartments(departments, content)
  const relevant = dept ? [dept] : info.matches.slice(0,3)
  for (const item of relevant) {
    block.append(actionButton(item.name + ' 안내', () => {
      chat.close()
      openDepartment(item)
    }))
  }
  if (!relevant.length) block.append(actionButton('전체 진료과', () => {
    chat.close()
    field.value = ''
    renderSearch()
    location.hash = 'departments'
  }))
  const phrase = info.phrases[0] || relevant[0]?.phrases[0] || phrases['도움 요청'][0]
  block.append(phraseRow(phrase))
  const faq = document.createElement('details')
  const topic = [/통역|phiên dịch/i, /비용|진료비|chi phí/i, /보험|bảo hiểm/i, /이동|교통/, /약국|nhà thuốc/i].findIndex(re => re.test(content))
  const [title, answer] = relevant.length && topic < 0
    ? relevant[0].faq
    : [...document.querySelectorAll('#faq details')][topic+1].textContent.trim().split('\n')
  const summary = document.createElement('summary')
  summary.textContent = title
  const description = document.createElement('p')
  description.textContent = answer
  faq.append(summary,description)
  block.append(faq)
  const retry = actionButton('다시 시도하기', () => {
    if (pending) return
    selectDepartment(dept)
    input.value = content
    updateForm()
    form.requestSubmit()
  })
  retry.className = 'retry'
  error.after(retry)
  log.append(block)
  log.scrollTop = block.offsetTop
}

document.querySelector('#reset').onclick = () => {
  pending?.abort()
  pending = null
  messages.length = 0
  selectDepartment(null)
  log.replaceChildren()
  intro.hidden = false
  input.value = ''
  status.textContent = 'Enter로 전송 · Shift+Enter로 줄바꿈'
  updateForm()
  input.focus()
}

for (const button of document.querySelectorAll('#examples button')) {
  button.onclick = () => openChat(button.textContent)
}
input.oninput = updateForm
input.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    form.requestSubmit()
  }
}

form.onsubmit = async event => {
  event.preventDefault()
  const content = input.value.trim()
  if (pending || !content) return
  const dept = selected
  const question = {
    role: 'user',
    content: dept ? '[관심 진료과: ' + dept.name + ' / 참고 정보] ' + content : content,
  }
  const previous = log.querySelector('.fallback')
  if (previous) {
    if (previous.previousElementSibling?.textContent === (dept ? dept.name + ' · ' + content : content)) previous.previousElementSibling.remove()
    previous.remove()
  }
  intro.hidden = true
  show('user', dept ? dept.name + ' · ' + content : content)
  input.value = ''
  if (isUrgent(content)) {
    const alert = show('error', emergencyText)
    alert.append(phraseRow(emergencyPhrase))
    messages.push(question, { role: 'assistant', content: emergencyText })
    status.textContent = '응급 안내'
    updateForm()
    return
  }

  const controller = new AbortController()
  pending = controller
  status.textContent = '응답 생성 중…'
  updateForm()
  const timer = setTimeout(() => controller.abort(), 26000)
  try {
    const response = await fetch('/.netlify/functions/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [...messages, question] }),
      signal: controller.signal,
    })
    const data = await response.json().catch(() => null)
    if (pending !== controller) return
    if (!response.ok || typeof data?.answer !== 'string' || !data.answer.trim()) {
      status.textContent = '연결 오류 · HTTP ' + response.status
      input.value = content
      showFallback(content, dept)
      return
    }
    messages.push(question, { role: 'assistant', content: data.answer })
    const line = show('assistant', data.answer)
    if (/병원|지도|근처|지역|주변|하노이|호찌민|호치민|나트랑|푸꾸옥|다낭|bệnh viện/i.test(content)) {
      const region = [...document.querySelector('#city').options].slice(1).find(o =>
        content.replace('호치민','호찌민').includes(o.text) || content.toLowerCase().includes(o.value.toLowerCase()))
      line.append(actionButton((region ? region.text + ' ' : '지역별 ') + '병원 찾기', () => {
        chat.close()
        if (region) document.querySelector('#city').value = region.value
        chooseSpecialty(dept)
      }))
      log.scrollTop = log.scrollHeight
    }
    status.textContent = '답변 완료'
  } catch {
    if (pending !== controller) return
    status.textContent = controller.signal.aborted ? '요청 시간 초과' : '네트워크 연결 오류'
    input.value = content
    showFallback(content, dept)
  } finally {
    clearTimeout(timer)
    if (pending === controller) {
      pending = null
      updateForm()
    }
  }
}

const phrases = {
  '증상 설명': [
    ['여기가 아파요.', 'Tôi bị đau ở đây.'],
    ['어제부터 열이 나요.', 'Tôi bị sốt từ hôm qua.'],
    ['배가 아파요.', 'Tôi bị đau bụng.'],
  ],
  '통증 부위': [
    ['머리가 아파요.', 'Tôi bị đau đầu.'],
    ['허리가 아파요.', 'Tôi bị đau lưng.'],
    ['다리가 아파요.', 'Tôi bị đau chân.'],
    ['이가 아파요.', 'Tôi bị đau răng.'],
  ],
  '병원 접수': [
    ['어디에서 접수하나요?', 'Tôi đăng ký khám ở đâu?'],
    ['어떤 서류가 필요한가요?', 'Tôi cần những giấy tờ gì?'],
    ['어디에서 기다리면 되나요?', 'Tôi nên đợi ở đâu?'],
  ],
  '도움 요청': [
    ['도와주세요.', 'Xin hãy giúp tôi.'],
    ['의료진을 불러 주세요.', 'Xin hãy gọi nhân viên y tế giúp tôi.'],
    ['천천히 다시 말씀해 주세요.', 'Xin vui lòng nói lại chậm hơn.'],
  ],
  '한국어 통역': [
    ['한국어 통역이 가능한가요?', 'Ở đây có phiên dịch viên tiếng Hàn không?'],
    ['통역을 미리 신청해야 하나요?', 'Tôi có cần đăng ký phiên dịch trước không?'],
    ['통역 비용은 얼마인가요?', 'Phí phiên dịch là bao nhiêu?'],
  ],
  '알레르기·복용약': [
    ['약물 알레르기가 있어요.', 'Tôi bị dị ứng thuốc.'],
    ['이 약에 알레르기가 있어요.', 'Tôi bị dị ứng với thuốc này.'],
    ['현재 이 약을 복용하고 있어요.', 'Hiện tôi đang dùng thuốc này.'],
  ],
  '약국 이용': [
    ['처방전이 여기 있어요.', 'Đây là đơn thuốc của tôi.'],
    ['복용 방법을 적어 주세요.', 'Xin hãy viết giúp tôi cách dùng thuốc.'],
    ['약사와 상담할 수 있나요?', 'Tôi có thể trao đổi với dược sĩ không?'],
  ],
  '응급 요청': [
    emergencyPhrase,
    ['환자가 의식이 없어요.', 'Bệnh nhân bất tỉnh.'],
    ['숨쉬기가 힘들어요.', 'Tôi bị khó thở.'],
  ],
  '검사·진료비': [
    ['무슨 검사인가요?', 'Đây là xét nghiệm gì?'],
    ['예상 진료비는 얼마인가요?', 'Chi phí khám bệnh dự kiến là bao nhiêu?'],
    ['검사비도 포함되나요?', 'Chi phí này đã bao gồm phí xét nghiệm chưa?'],
    ['영수증을 받을 수 있나요?', 'Tôi có thể xin biên lai không?'],
  ],
}
const categories = document.querySelector('.categories')
const translation = document.querySelector('#translation')

document.querySelector('#help-phrase').append(phraseRow(emergencyPhrase))

for (const [topic, pairs] of Object.entries(phrases)) {
  const button = document.createElement('button')
  button.textContent = topic
  button.onclick = () => {
    for (const item of categories.children) item.setAttribute('aria-pressed', item === button)
    translation.replaceChildren(...pairs.map(phraseRow))
  }
  categories.append(button)
}
categories.firstElementChild.click()

const search = document.querySelector('#search')
const field = search.querySelector('input')
const cards = document.querySelector('#cards')
const results = document.querySelector('#results')
const all = document.querySelector('#all')
const dialog = document.querySelector('#detail')
const context = document.querySelector('#context')
const emergencyText = '응급 상황이 의심되면 검색이나 AI 답변을 기다리지 말고 즉시 베트남 구급차 115에 전화하세요.'
let selected = null

function selectDepartment(department) {
  selected = department
  context.hidden = !selected
  context.textContent = selected ? selected.name + ' 관련 질문  ×' : ''
  context.setAttribute('aria-label', selected ? selected.name + ' 선택 해제' : '선택 해제')
}
context.onclick = () => selectDepartment(null)

for (const id of ['warning', 'urgent-info']) {
  const box = document.getElementById(id)
  const link = document.createElement('a')
  link.href = 'tel:115'
  link.className = 'notice'
  link.append(createElement(PhoneCall), emergencyText)
  box.append(link, phraseRow(emergencyPhrase))
}

function openDepartment(dept) {
  selectDepartment(dept)
  document.querySelector('#dept-title').replaceChildren(createElement(dept.icon), dept.name)
  document.querySelector('#urgent-info').hidden = !dept.emergency
  document.querySelector('#description').textContent = dept.intro
  document.querySelector('#symptoms').textContent = dept.symptoms
  document.querySelector('#tip').textContent = dept.tip
  document.querySelector('#medical-phrases').replaceChildren(...dept.phrases.map(phraseRow))
  dialog.querySelector('details').open = false
  dialog.querySelector('summary').textContent = dept.faq[0]
  dialog.querySelector('details p').textContent = dept.faq[1]
  document.querySelector('#suggestion').textContent = dept.prompt
  dialog.showModal()
  dialog.scrollTop = 0
}

document.querySelector('#map-dept').onclick = () => {
  dialog.close()
  chooseSpecialty(selected)
}
document.querySelector('#close').onclick = () => dialog.close()
function startQuestion(prompt) {
  dialog.close()
  openChat(prompt)
}
document.querySelector('#ask').onclick = () => startQuestion()
document.querySelector('#suggestion').onclick = () => startQuestion(selected.prompt)

function renderSearch() {
  const query = normalize(field.value)
  const urgent = isUrgent(query) || /응급|구급차|115/.test(query)
  const { matches, phrases: matched } = searchDepartments(departments, query)
  const expressions = document.querySelector('#matches')
  const unknown = query && !matches.length && !urgent
  const pairs = matched.length ? matched : unknown ? phrases['도움 요청'].slice(0,2) : matches.slice(0, 1).map(d => d.phrases[0])
  document.querySelector('#continue').hidden = !query || urgent
  expressions.replaceChildren(...(query && !urgent ? pairs : []).map(phraseRow))
  if (urgent) {
    const emergency = departments.find(d => d.emergency)
    matches.splice(0, matches.length, emergency, ...matches.filter(d => !d.emergency))
  }
  results.textContent = unknown ? '전체 진료과 안내' : query ? '관련 진료과 ' + matches.length + '개' : '진료과 안내'
  all.hidden = !query
  document.querySelector('#warning').hidden = !urgent
  document.querySelector('#departments>p').hidden = urgent
  document.querySelector('#empty').hidden = Boolean(matches.length)
  cards.replaceChildren(...(unknown ? departments : matches).map(dept => {
    const button = document.createElement('button')
    const name = document.createElement('span')
    const symptoms = document.createElement('small')
    name.textContent = dept.name
    symptoms.textContent = dept.symptoms
    button.classList.toggle('emergency', Boolean(dept.emergency))
    button.append(createElement(dept.icon), name, symptoms)
    button.onclick = () => openDepartment(dept)
    return button
  }))
}
document.querySelector('#continue').onclick = () => {
  selectDepartment(null)
  openChat(field.value.trim())
}
field.oninput = renderSearch
search.onsubmit = event => {
  event.preventDefault()
  renderSearch()
  results.focus({ preventScroll: true })
  results.scrollIntoView({ block: 'start' })
}
all.onclick = () => {
  field.value = ''
  renderSearch()
  field.focus()
}
renderSearch()
