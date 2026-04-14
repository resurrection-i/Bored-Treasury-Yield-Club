import { extractSafePayload, fetchLifiQuote } from '../clients/lifi.js'
import { proposeSafeTransaction } from '../clients/safe.js'

async function main() {
  console.log('1. Fetching LI.FI quote...')
  const quote = await fetchLifiQuote()
  const payload = extractSafePayload(quote)
  console.log('2. Extracted Safe payload:')
  console.log(JSON.stringify(payload, null, 2))

  console.log('3. Proposing transaction to Safe...')
  const result = await proposeSafeTransaction(payload)

  console.log('4. Proposed transaction successfully:')
  console.log(JSON.stringify({
    quoteId: quote.id,
    safeTxHash: result.safeTxHash
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
