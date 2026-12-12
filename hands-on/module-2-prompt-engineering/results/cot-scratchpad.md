# D17 — CoT with hidden scratchpad

**Question:** Policy: the monthly plan return window is 30 days from the purchase date. A customer purchased 10 days ago. How many days remain in the return window?

## User-visible answer

20

## Logs only (scratchpad — never shown to the user)

// Define the purchase date
  let purchaseDate = 10
  
  // Define the return window
  let returnWindow = 30
  
  // Calculate the remaining days in the return window
  let remainingDays = returnWindow - purchaseDate
  
  // Print the result
  print(remainingDays)
