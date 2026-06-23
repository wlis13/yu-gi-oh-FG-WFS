import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const defaultInput = path.resolve(
  'C:/Users/WFS/.codex/attachments/558c8180-44cc-429c-88b4-437bc69d6735/pasted-text.txt',
)
const inputFile = process.argv[2] ? path.resolve(process.argv[2]) : defaultInput
const outputFile = process.argv[3]
  ? path.resolve(process.argv[3])
  : path.resolve('src/data/cards.json')

const raw = await readFile(inputFile, 'utf8')
const lines = raw.split(/\r?\n/)

const cardLinePattern =
  /^(\d{3})\s+(.+?)\s+-\s*([ \d]*)\/([ \d]*)\s+-\s+(\d{8})\s+(\d+|N\/A)\s*$/

const normalizeKey = (value) =>
  value
    .toLowerCase()
    .replace(/card password reference sorted by\s*/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

const parseStat = (value) => {
  const trimmed = value.trim()
  return trimmed === '' ? null : Number(trimmed)
}

const parseCost = (value) => (value === 'N/A' ? null : Number(value))

const cardsByNumber = new Map()
const occurrences = []
const sectionMap = new Map()

let currentReference = 'cost'
let currentGroup = '999999 Starchips'

const pushSectionCard = (reference, group, cardId) => {
  const sectionKey = `${reference}::${group ?? 'Ungrouped'}`
  if (!sectionMap.has(sectionKey)) {
    sectionMap.set(sectionKey, {
      reference,
      group: group ?? 'Ungrouped',
      cards: [],
    })
  }

  const section = sectionMap.get(sectionKey)
  if (!section.cards.includes(cardId)) {
    section.cards.push(cardId)
  }
}

for (let index = 0; index < lines.length; index += 1) {
  const line = lines[index]
  const trimmed = line.trim()
  const next = lines[index + 1]?.trim() ?? ''

  const referenceMatch = trimmed.match(/^CARD PASSWORD Reference sorted by (.+)$/i)
  if (referenceMatch) {
    currentReference = normalizeKey(referenceMatch[1])
    currentGroup = currentReference === 'card_number' ? 'Card Number' : null
    continue
  }

  if (
    trimmed &&
    /^-+$/.test(next) &&
    !/^No\s+Title/i.test(trimmed) &&
    !/^=+$/.test(trimmed)
  ) {
    currentGroup = trimmed
    if (/Starchips/i.test(trimmed) || /^Not Redeemable$/i.test(trimmed)) {
      currentReference = 'cost'
    }
    continue
  }

  const cardMatch = line.match(cardLinePattern)
  if (!cardMatch) {
    continue
  }

  const [, id, title, attackRaw, defenseRaw, password, costRaw] = cardMatch
  const attack = parseStat(attackRaw)
  const defense = parseStat(defenseRaw)
  const cost = parseCost(costRaw)
  const number = Number(id)
  const occurrence = {
    id,
    number,
    title: title.trim(),
    attack,
    defense,
    password,
    cost,
    costRaw,
    reference: currentReference,
    group: currentGroup ?? 'Ungrouped',
    line: index + 1,
  }

  occurrences.push(occurrence)
  pushSectionCard(occurrence.reference, occurrence.group, id)

  const existing = cardsByNumber.get(id)
  const shouldReplace =
    !existing ||
    (occurrence.reference === 'card_number' && existing.reference !== 'card_number')

  if (shouldReplace) {
    cardsByNumber.set(id, occurrence)
  }
}

const allCardIds = [...cardsByNumber.keys()].sort((a, b) => Number(a) - Number(b))

const occurrenceByCard = allCardIds.reduce((accumulator, id) => {
  accumulator[id] = occurrences.filter((occurrence) => occurrence.id === id)
  return accumulator
}, {})

const uniqueSorted = (values) => [...new Set(values)].sort()

const cards = allCardIds.map((id) => {
  const canonical = cardsByNumber.get(id)
  const cardOccurrences = occurrenceByCard[id]
  const typeGroups = cardOccurrences
    .filter((occurrence) => occurrence.reference === 'card_type')
    .map((occurrence) => occurrence.group)
  const notRedeemable = cardOccurrences.some(
    (occurrence) => occurrence.costRaw === 'N/A' || occurrence.group === 'Not Redeemable',
  )
  const observedCosts = uniqueSorted(
    cardOccurrences.map((occurrence) => occurrence.costRaw),
  )

  return {
    id,
    number: canonical.number,
    title: canonical.title,
    attack: canonical.attack,
    defense: canonical.defense,
    hasStats: canonical.attack !== null && canonical.defense !== null,
    password: canonical.password,
    listedCost: canonical.cost,
    starchipCost: notRedeemable ? null : canonical.cost,
    costRaw: canonical.costRaw,
    observedCosts,
    isRedeemable: !notRedeemable,
    types: uniqueSorted(typeGroups),
  }
})

const byCost = {}
for (const card of cards) {
  const key = card.isRedeemable ? String(card.starchipCost) : 'notRedeemable'
  byCost[key] ??= []
  byCost[key].push(card.id)
}

const byType = {}
for (const card of cards) {
  for (const type of card.types) {
    byType[type] ??= []
    byType[type].push(card.id)
  }
}

const data = {
  meta: {
    sourceFile: inputFile,
    generatedAt: new Date().toISOString(),
    totalCards: cards.length,
    totalParsedRows: occurrences.length,
    notes: [
      'Cards are deduplicated by card number.',
      'The CARD NUMBER section is used as the canonical row when available.',
      'starchipCost is null when the card appears in a Not Redeemable/N/A section.',
    ],
  },
  cards,
  indexes: {
    byCost,
    byType,
    notRedeemable: byCost.notRedeemable ?? [],
  },
  sections: [...sectionMap.values()],
}

await mkdir(path.dirname(outputFile), { recursive: true })
await writeFile(outputFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8')

console.log(
  `Generated ${cards.length} cards from ${occurrences.length} parsed rows at ${outputFile}`,
)
