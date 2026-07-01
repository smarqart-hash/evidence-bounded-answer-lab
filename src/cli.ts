import { writeRunPacket } from './runtime/run-packet'

const summary = await writeRunPacket()

console.log(`Evidence-bounded answer lab completed: ${summary.status}`)
console.log(`Run packet: examples/runs/${summary.runId}`)
console.log(`Cases: ${summary.cases.length}`)
console.log(`Fail-closed cases: ${summary.cases.filter((item) => item.answerMode.startsWith('abstain_')).length}`)
