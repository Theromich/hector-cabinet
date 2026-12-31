import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownToLine, ArrowUpRight, Check, ChevronDown, CircleAlert,
  CircleHelp, ClipboardList, Clock3, FileText, FlaskConical, PackageCheck, Truck, CircleCheckBig,
} from 'lucide-react'
import { getItems, materialUrl, shipmentDocument, stages, type Order, type Item } from './order'
import './styles.css'

type Filter = 'all' | 'matched' | 'pending'
type LoadState = { status: 'loading' | 'error' } | { status: 'ready'; order: Order }
const stageIcons = [ClipboardList, PackageCheck, FileText, Truck, CircleCheckBig]
const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'matched', label: 'Подобраны' },
  { value: 'pending', label: 'Ожидают подбора' },
]

function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [stage, setStage] = useState(() => stages.findIndex((step) => step.document === 'invoice'))

  useEffect(() => {
    const controller = new AbortController()

    async function loadOrder() {
      try {
        const response = await fetch(materialUrl('materials/order.json'), {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Order request failed')
        const order: Order = await response.json()
        if (!controller.signal.aborted) setLoad({ status: 'ready', order })
      } catch {
        if (!controller.signal.aborted) setLoad({ status: 'error' })
      }
    }

    void loadOrder()
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setLoad({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }

  return (
    <>
      <a className="skip-link" href="#main">К содержанию</a>
      <main className="shell main-layout" id="main">
        {load.status === 'ready' && (
          <>
            <div className="page-heading">
              <h1>Заявка № {load.order.number}</h1>
              <label className="scenario">
                <FlaskConical size={16} aria-hidden="true" />
                <span>Демо-сценарий</span>
                <span className="select-wrap">
                  <select value={stage} onChange={(event) => setStage(Number(event.target.value))}>
                    {stages.map((step, index) => <option key={step.title} value={index}>{step.title}</option>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </span>
              </label>
            </div>
            <OrderProgress stage={stage} />
            <Cabinet key={stage} order={load.order} stage={stage} />
          </>
        )}
        {load.status === 'loading' && <Skeleton />}
        {load.status === 'error' && (
          <section className="panel error-panel" role="alert">
            <h1>Заявка не загрузилась</h1>
            <p>Попробуйте ещё раз.</p>
            <button type="button" className="primary-button" onClick={retry}>Повторить загрузку</button>
          </section>
        )}
      </main>
      <footer className="shell site-footer">
        <span>Гектор · Кабинет покупателя</span><span>Данные и документы учебные</span>
      </footer>
    </>
  )
}

function OrderProgress({ stage }: { stage: number }) {
  return (
    <section className="panel progress-panel" aria-label="Ход заявки">
      <ol className="steps" aria-label="Этапы обработки">
        {stages.map((step, index) => {
          const Icon = index < stage ? Check : stageIcons[index]

          return (
            <li key={step.title} className={index === stage ? 'current' : index < stage ? 'complete' : 'upcoming'} aria-current={index === stage ? 'step' : undefined}>
              <span className="step-icon"><Icon size={19} aria-hidden="true" /></span>
              <span>
                <span className="step-title">{step.title}</span>
                <span className="step-description">{step.description}</span>
              </span>
              {index < stage && <span className="sr-only">Этап пройден</span>}
              {index > stage && <span className="sr-only">Этап ещё не начался</span>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Cabinet({ order, stage }: { order: Order; stage: number }) {
  const [filter, setFilter] = useState<Filter>('all')
  const items = getItems(order, stage)
  const matched = items.filter((item) => item.status === 'matched').length
  const pending = items.length - matched
  const awaiting = items.find((item) => item.status === 'pending')
  const total = items.reduce((sum, item) => sum + (item.lineTotalKopecks ?? 0), 0)
  const { document, paymentConfirmed } = stages[stage]
  const invoiceReady = document !== null
  const shipped = document === 'upd'
  const file = shipped ? shipmentDocument : order.invoice
  const visibleItems = filter === 'all' ? items : items.filter((item) => item.status === filter)
  const counts = { all: items.length, matched, pending }
  const money = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: order.currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
  })
  const formatMoney = (kopecks: number) => money.format(kopecks / 100)

  return (
    <div className="cabinet-grid">
      <div className="cabinet-sidebar">
        <InvoicePanel
          file={file}
          totalCount={items.length}
          ready={invoiceReady}
          amount={formatMoney(total)}
          matched={matched}
          shipped={shipped}
          paymentStatus={paymentConfirmed ? 'paid' : order.paymentStatus}
        />

        <section className="panel payer-panel" id="payer" aria-labelledby="payer-title">
          <h2 id="payer-title">Реквизиты плательщика</h2>
          <p className="payer-name">{order.payer.name}</p>
          <dl className="payer-details">
            <div><dt>ИНН</dt><dd>{order.payer.inn}</dd></div>
            <div><dt>КПП</dt><dd>{order.payer.kpp}</dd></div>
            <div><dt>Адрес</dt><dd>{order.payer.address}</dd></div>
            <div><dt>Электронная почта</dt><dd>{order.payer.email}</dd></div>
          </dl>
        </section>
      </div>

      <section className="positions-panel" id="positions" aria-labelledby="positions-title">
        <div className="section-header">
          <div className="positions-heading">
            <h2 id="positions-title">Товарные позиции</h2>
            <p>Подобрано <strong>{matched} из {items.length}</strong></p>
          </div>
          <div className="filters" role="group" aria-label="Фильтр позиций">
            {filters.map(({ value, label }) => (
              <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label} <span>{counts[value]}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="positions-content">
          {invoiceReady && awaiting && (
            <div className="next-action next-action-pending" role="status">
              <CircleAlert size={20} aria-hidden="true" />
              <div>
                <strong>{awaiting.clientName} · Ожидает подбора</strong>
                <p>Позиция № {awaiting.id} не входит {shipped ? 'в отгрузку' : 'в счёт'}. Итог по заявке может измениться.</p>
              </div>
            </div>
          )}
          {!invoiceReady && (
            <div className="next-action" role="status">
              <CircleHelp size={20} aria-hidden="true" />
              <div>
                <strong>Пока от вас ничего не требуется</strong>
                <p>{stage === 0
                  ? 'Дальше начнём подбирать товары и уточнять условия отгрузки.'
                  : 'Счёт появится здесь, когда предложение будет готово.'}</p>
              </div>
            </div>
          )}
          {visibleItems.length > 0
            ? <Positions items={visibleItems} formatMoney={formatMoney} shipped={shipped} />
            : <p className="empty-state" role="status">{filter === 'matched' ? 'Пока нет подобранных позиций.' : 'Все позиции подобраны.'}</p>}
          <div className="summary">
            <div>
              <strong>Итого по подобранным позициям</strong>
              <p>{pending > 0 ? 'Сумма может измениться после подбора оставшихся товаров.' : 'В сумму входят все позиции заявки.'}</p>
            </div>
            <strong className="summary-price">{matched > 0 ? formatMoney(total) : 'Пока нет суммы'}</strong>
            {invoiceReady && (
              <div className="summary-download">
                <DocumentDownload file={file} shipped={shipped} />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function DocumentDownload({ file, shipped }: { file: Order['invoice']; shipped: boolean }) {
  return (
    <a className="download-button" href={materialUrl(file.url)} download={file.filename}>
      <ArrowDownToLine size={19} aria-hidden="true" /> {shipped ? 'Скачать УПД' : 'Скачать счёт PDF'}
    </a>
  )
}

function InvoicePanel({ file, totalCount, ready, amount, matched, shipped, paymentStatus }: {
  file: Order['invoice']
  totalCount: number
  ready: boolean
  amount: string
  matched: number
  shipped: boolean
  paymentStatus: 'unpaid' | 'paid'
}) {
  const paid = paymentStatus === 'paid'
  const stateClass = !ready ? 'invoice-panel-waiting' : paid ? 'invoice-panel-paid' : ''

  return (
    <section className={['invoice-panel', stateClass].filter(Boolean).join(' ')} aria-labelledby="invoice-title">
      <div className="invoice-header">
        <span className="invoice-icon"><FileText size={22} aria-hidden="true" /></span>
        {ready && (
          <span className={paid ? 'payment payment-paid' : 'payment'}>
            <span /> {shipped ? 'Счёт оплачен' : paid ? 'Оплачен' : 'Не оплачен'}
          </span>
        )}
      </div>
      <div className="invoice-body">
        <div className="invoice-content" aria-hidden={!ready}>
          {ready && <h2 id="invoice-title" className="sr-only">{shipped ? 'Учебный УПД' : 'Учебный счёт'}</h2>}
          <p className="invoice-number">
            {shipped ? 'УПД № ' : '№ '}{file.number}
            <span className="invoice-coverage">{matched} из {totalCount} позиций</span>
          </p>
          <div className="invoice-total">{amount}</div>
          {ready ? <DocumentDownload file={file} shipped={shipped} /> : <div className="invoice-download-space" />}
          <p className="invoice-note">{shipped ? 'Учебный передаточный документ.' : paid ? 'PDF сформирован до оплаты.' : 'Оплата не требуется.'}</p>
        </div>
        {!ready && (
          <div>
            <h2 id="invoice-title">Счёт ещё не выставлен</h2>
            <p className="invoice-number">Появится после подготовки предложения</p>
          </div>
        )}
      </div>
    </section>
  )
}

function Positions({ items, formatMoney, shipped }: {
  items: Item[]
  formatMoney: (kopecks: number) => string
  shipped: boolean
}) {
  return (
    <table className="positions-table" role="table" aria-label="Позиции заявки">
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">№</th>
          <th scope="col" role="columnheader">Вы запросили / Предложение поставщика</th>
          <th scope="col" role="columnheader">Кол-во</th>
          <th scope="col" role="columnheader">Цена за ед.</th>
          <th scope="col" role="columnheader">Сумма</th>
          <th scope="col" role="columnheader">Отгрузка</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {items.map((item) => (
          <tr role="row" key={item.id} className={item.status === 'pending' ? 'pending-row' : undefined}>
            <td role="cell" className="row-number"><span className="mobile-label">Позиция</span>{item.id}</td>
            <td role="cell" className="product-cell">
              <span className="mobile-label">Вы запросили</span>
              <strong>{item.clientName}</strong>
              {item.supplierName
                ? <span className="supplier"><ArrowUpRight size={14} aria-hidden="true" /><span><span className="sr-only">Предложение поставщика. </span>{item.supplierName}</span></span>
                : <span className="pending-label"><Clock3 size={14} aria-hidden="true" /> Ожидает подбора</span>}
            </td>
            <td role="cell" className="numeric"><span className="mobile-label">Кол-во</span>{item.quantity} {item.unit}</td>
            <td role="cell" className="numeric"><span className="mobile-label">Цена за ед.</span>{item.unitPriceKopecks === null ? '—' : formatMoney(item.unitPriceKopecks)}</td>
            <td role="cell" className="numeric line-total"><span className="mobile-label">Сумма</span>{item.lineTotalKopecks === null ? '—' : formatMoney(item.lineTotalKopecks)}</td>
            <td role="cell" className="shipping"><span className="mobile-label">Отгрузка</span>{shipped && item.status === 'matched' ? 'Отгружено' : item.shippingEta ?? 'Уточняется'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Skeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Загружаем заявку</span>
      <div className="skeleton-layout" aria-hidden="true">
        <div className="page-heading"><div className="skeleton bar-title" /></div>
        <div className="panel skeleton-card progress-panel skeleton-steps">
          {stages.map((step) => <div key={step.title}><div className="skeleton circle" /><div className="skeleton bar-description" /></div>)}
        </div>
        <div className="cabinet-grid">
          <div className="cabinet-sidebar">
            <div className="panel skeleton-card invoice-panel skeleton-invoice">
              <div className="skeleton circle" />
              <div className="skeleton bar-heading" />
              <div className="skeleton bar-description" />
              <div className="skeleton bar-download" />
            </div>
            <div className="panel skeleton-card payer-panel">
              <div className="skeleton bar-heading" /><div className="skeleton bar-description" />
            </div>
          </div>
          <div className="panel skeleton-card positions-panel">
            <div className="skeleton bar-heading" />
            {Array.from({ length: 5 }, (_, index) => <div className="skeleton bar-row" key={index} />)}
          </div>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
