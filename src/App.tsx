import { useMemo, useState } from 'react'
import cardsData from './data/cards.json'
import './App.css'

type Card = {
  id: string
  title: string
  attack: number | null
  defense: number | null
  password: string
  listedCost: number | null
  starchipCost: number | null
  isRedeemable: boolean
  types: string[]
}

const cards = cardsData.cards as Card[]

const formatStat = (value: number | null) => (value === null ? '-' : value.toLocaleString('en-US'))
const formatCost = (card: Card) =>
  card.isRedeemable && card.starchipCost !== null
    ? card.starchipCost.toLocaleString('en-US')
    : 'N/A'

function App() {
  const [nameSearch, setNameSearch] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)

  const cardTypes = useMemo(
    () => [...new Set(cards.flatMap((card) => card.types))].sort(),
    [],
  )

  const filteredCards = useMemo(() => {
    const normalizedSearch = nameSearch.trim().toLowerCase()

    return cards.filter((card) => {
      const matchesName =
        normalizedSearch === '' || card.title.toLowerCase().includes(normalizedSearch)
      const matchesType = selectedType === '' || card.types.includes(selectedType)

      return matchesName && matchesType
    })
  }, [nameSearch, selectedType])

  const redeemableCount = cards.filter((card) => card.isRedeemable).length
  const monsterCount = cards.filter((card) => card.attack !== null && card.defense !== null).length

  return (
    <main className="app-shell">
      <section className="toolbar" aria-label="Resumo das cartas">
        <div>
          <p className="eyebrow">Yu-Gi-Oh Forbidden Memories</p>
          <h1>Card password database</h1>
        </div>
        <dl className="stats">
          <div>
            <dt>Cards</dt>
            <dd>{cards.length}</dd>
          </div>
          <div>
            <dt>Redeemable</dt>
            <dd>{redeemableCount}</dd>
          </div>
          <div>
            <dt>Monsters</dt>
            <dd>{monsterCount}</dd>
          </div>
        </dl>
      </section>

      <section className="filters" aria-label="Filtros de cartas">
        <label>
          <span>Nome</span>
          <input
            type="search"
            value={nameSearch}
            onChange={(event) => setNameSearch(event.target.value)}
            placeholder="Blue Eyes White Dragon"
          />
        </label>

        <label>
          <span>Tipo</span>
          <select
            value={selectedType}
            onChange={(event) => setSelectedType(event.target.value)}
          >
            <option value="">Todos os tipos</option>
            {cardTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <p className="result-count">
          {filteredCards.length.toLocaleString('en-US')} de {cards.length.toLocaleString('en-US')}{' '}
          cartas
        </p>
      </section>

      <section className="table-wrap" aria-label="Todas as cartas">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Title</th>
              <th>ATK</th>
              <th>DEF</th>
              <th>Password</th>
              <th>Cost</th>
              <th>Type</th>
            </tr>
          </thead>
          <tbody>
            {filteredCards.map((card) => (
              <tr
                key={card.id}
                className={selectedCardId === card.id ? 'selected-card' : undefined}
                onClick={() =>
                  setSelectedCardId((currentId) => (currentId === card.id ? null : card.id))
                }
              >
                <td>{card.id}</td>
                <td>{card.title}</td>
                <td>{formatStat(card.attack)}</td>
                <td>{formatStat(card.defense)}</td>
                <td className="password">{card.password}</td>
                <td>{formatCost(card)}</td>
                <td>{card.types.join(', ') || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}

export default App
