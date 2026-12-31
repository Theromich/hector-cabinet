export interface Item {
  id: number
  clientName: string
  supplierName: string | null
  supplierSku: string | null
  quantity: number
  unit: string
  unitPriceKopecks: number | null
  lineTotalKopecks: number | null
  shippingEta: string | null
  status: 'matched' | 'pending'
}

export interface Order {
  number: string
  currency: string
  paymentStatus: 'unpaid'
  payer: {
    name: string
    inn: string
    kpp: string
    address: string
    email: string
  }
  invoice: {
    number: string
    filename: string
    url: string
  }
  items: Item[]
}

export const stages = [
  { title: 'Заявка получена', description: 'Проверяем список товаров', limit: 0, document: null, paymentConfirmed: false },
  { title: 'Подбираем товары', description: 'Уточняем цены и сроки', limit: 4, document: null, paymentConfirmed: false },
  { title: 'Счёт готов', description: 'По подобранным позициям', limit: Infinity, document: 'invoice', paymentConfirmed: false },
  { title: 'Отгрузка', description: 'Счёт оплачен', limit: Infinity, document: 'invoice', paymentConfirmed: true },
  { title: 'Товар отгружен', description: 'По позициям счёта', limit: Infinity, document: 'upd', paymentConfirmed: true },
] as const

export const shipmentDocument = {
  number: 'DEMO-UPD-853933',
  filename: 'upd-demo.pdf',
  url: '/materials/upd-demo.pdf',
}

export function getItems(order: Order, stage: number): Item[] {
  return order.items.map((item, index) => {
    if (index < stages[stage].limit) return item

    return {
      ...item,
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
      status: 'pending',
    }
  })
}

export function materialUrl(path: string) {
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}
