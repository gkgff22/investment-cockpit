import Papa from 'papaparse'

interface CsvRow {
  Symbol?: string
  Description?: string
  Quantity?: string
  Cost?: string
  [key: string]: string | undefined
}

export interface ParsedHolding {
  ticker: string
  company_name: string
  shares: number
  cost_basis: number  // per share
}

export function parseFirstradeCSV(csvText: string): ParsedHolding[] {
  const { data } = Papa.parse<CsvRow>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: h => h.trim(),
  })

  return data.flatMap(row => {
    const ticker = row['Symbol']?.trim()
    // Skip empty symbols, cash, and money market entries
    if (!ticker || /^(CASH|--|MM|FDRXX)/.test(ticker)) return []

    const shares = parseFloat((row['Quantity'] ?? '').replace(/,/g, ''))
    const totalCost = parseFloat((row['Cost'] ?? '').replace(/[,$]/g, ''))

    if (!isFinite(shares) || shares <= 0) return []
    if (!isFinite(totalCost) || totalCost <= 0) return []

    return [{
      ticker,
      company_name: (row['Description'] ?? ticker).trim(),
      shares,
      cost_basis: totalCost / shares,
    }]
  })
}
