// Provisions the App Service Plan and Web App that .github/workflows/main_arsenal.yml deploys to.
// Deploy with:
//   az deployment group create \
//     --resource-group <rg-name> \
//     --template-file IaC/main.bicep \
//     --parameters steamApiKey=$STEAM_API_KEY

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('Base name used to derive resource names.')
param appName string = 'Arsenal'

@description('App Service Plan SKU (e.g. F1 is the free plan).')
param skuName string = 'F1'

@description('Name of the existing App Service Plan to converge on.')
param appServicePlanName string = 'ASP-Arsenal-81f3'

@description('Steam Web API key, injected as an app setting. Marked @secure so it never appears in deployment logs or the Azure activity log.')
@secure()
param steamApiKey string

var webAppName = appName

resource appServicePlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: appServicePlanName
  location: location
  sku: {
    name: skuName
  }
  kind: 'linux'
  properties: {
    reserved: true
  }
}

resource webApp 'Microsoft.Web/sites@2023-12-01' = {
  name: webAppName
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: appServicePlan.id
    siteConfig: {
      linuxFxVersion: 'DOTNETCORE|10.0'
      // Set explicitly so it replaces any startup command left on the Web App.
      appCommandLine: 'dotnet Arsenal.Api.dll'
      appSettings: [
        {
          name: 'STEAM_API_KEY'
          value: steamApiKey
        }
        {
          name: 'WEBSITE_RUN_FROM_PACKAGE'
          value: '1'
        }
      ]
    }
  }
}

@description('Default hostname of the deployed Web App.')
output webAppHostname string = webApp.properties.defaultHostName
