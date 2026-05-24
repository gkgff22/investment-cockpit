import { parseFirstradeCSV } from './csv'

const SAMPLE_CSV = `Account Number,Symbol,Description,Quantity,Price,Amount,Cost,Gain/Loss %,Gain/Loss Amount,Value
12345678,AAPL,"APPLE INC",10.00,182.52,"1,825.20","1,500.00",21.68%,"325.20","1,825.20"
12345678,NVDA,"NVIDIA CORP",5.00,890.00,"4,450.00","2,000.00",122.5%,"2,450.00","4,450.00"
`

test('parses Firstrade CSV into holdings', () => {
  const result = parseFirstradeCSV(SAMPLE_CSV)
  expect(result).toHaveLength(2)
  expect(result[0]).toMatchObject({
    ticker: 'AAPL',
    company_name: 'APPLE INC',
    shares: 10,
    cost_basis: 150,  // cost per share = 1500 / 10
  })
  expect(result[1]).toMatchObject({
    ticker: 'NVDA',
    shares: 5,
    cost_basis: 400,  // 2000 / 5
  })
})

test('ignores rows with empty or invalid symbol', () => {
  const csv = `Symbol,Quantity,Cost\n,10,1000\nCASH,1,1000\nAAPL,5,750\n`
  const result = parseFirstradeCSV(csv)
  expect(result).toHaveLength(1)
  expect(result[0].ticker).toBe('AAPL')
})
