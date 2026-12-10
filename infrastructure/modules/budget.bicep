// Monthly cost budget on the resource group. The staging database (Basic, about 5 a month) is the only
// planned cost besides cents; anything above that means something left its free amount.

@description('Budget name.')
param budgetName string

@description('Monthly amount in the billing currency.')
@minValue(1)
param amount int

@description('First day of the first budget month (yyyy-MM-01). Keep it fixed: a budget start date in the past can\'t be changed.')
param startDate string

@description('Emails that receive the 80% and 100% notifications.')
param contactEmails string[]

resource budget 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: budgetName
  properties: {
    category: 'Cost'
    amount: amount
    timeGrain: 'Monthly'
    timePeriod: {
      startDate: startDate
    }
    notifications: {
      actual80: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 80
        thresholdType: 'Actual'
        contactEmails: contactEmails
      }
      actual100: {
        enabled: true
        operator: 'GreaterThanOrEqualTo'
        threshold: 100
        thresholdType: 'Actual'
        contactEmails: contactEmails
      }
    }
  }
}
