import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { cases } from "../public/patents/cases.js"

const notes = readFileSync(new URL("../docs/patent-cases.md", import.meta.url), "utf8")

function bilingual(pair) {
  assert.equal(pair.length, 2)
  assert.match(pair[0], /\p{Script=Han}/u)
  assert.match(pair[1], /[a-zA-Z]/)
  assert.doesNotMatch(pair[1], /\p{Script=Han}/u)
}

test("three stable case URLs each lead to three independent patent families", () => {
  assert.deepEqual(cases.map(row => row.id), ["luggage", "cup", "solar"])
  const all = cases.flatMap(row => row.records)
  assert.equal(new Set(all.map(r => r.id)).size, 9)
  assert.equal(new Set(all.map(r => r.family)).size, 9)
  for (const row of cases) {
    assert.equal(row.records.length, 3)
    assert.ok(new Set(row.records.map(r => r.id.slice(0, 2))).size >= 2)
    for (const pair of [row.question, row.keywords, row.experiment]) bilingual(pair)
    for (const plan of row.experiment) assert.match(plan, /\d/)
  }
})

test("every bilingual interpretation points to a source publication and documented family", () => {
  for (const record of cases.flatMap(row => row.records)) {
    const { id, title, url, priority, published, family, applicant } = record
    assert.match(id, /^(?:US|EP|CN|WO)\d+(?:A[12]?|B[12]|U)$/)
    assert.match(family, /^\d+$/)
    assert.ok(title.trim().length > 4)
    const language = { US: "en", WO: "en", CN: "zh", EP: "de" }[id.slice(0, 2)]
    assert.equal(url, "https://patents.google.com/patent/" + id + "/" + language)
    assert.ok(notes.includes("|[" + id + "](" + url + ")|" + family + "|"))
    for (const date of [priority, published]) assert.equal(new Date(date).toISOString().slice(0, 10), date)
    assert.ok(priority <= published)
    assert.equal(applicant === "", id === "US20180279815A1")
    for (const pair of [record.locator, record.mechanism, record.gap]) bilingual(pair)
    assert.match(record.locator[1], /Claims? \d/)
    assert.deepEqual(record.locator[0].match(/\d+/g), record.locator[1].match(/\d+/g))
  }
})
