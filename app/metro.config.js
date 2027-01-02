const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')
const { withUniwindConfig } = require('uniwind/metro')

const config = getDefaultConfig(__dirname)

// Domain logic in ../shared is used by the server too. Its package imports resolve from this app.
const sharedDir = path.resolve(__dirname, '../shared')
const srcDir = path.resolve(__dirname, 'src')
config.watchFolders = [sharedDir]
// expo-sqlite on web loads its wa-sqlite.wasm as an asset (expo-sqlite web setup).
config.resolver.assetExts.push('wasm')

const aliases = { '@shared/': sharedDir, '@/': srcDir }

const resolveDefault = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = resolveDefault ?? context.resolveRequest
  const alias = Object.keys(aliases).find((prefix) => moduleName.startsWith(prefix))
  if (alias) return resolve(context, path.join(aliases[alias], moduleName.slice(alias.length)), platform)
  const isPackage = !moduleName.startsWith('.') && !path.isAbsolute(moduleName)
  const fromShared = context.originModulePath.startsWith(sharedDir)
  const ctx = isPackage && fromShared ? { ...context, originModulePath: path.join(__dirname, 'package.json') } : context
  return resolve(ctx, moduleName, platform)
}

// Uniwind (Tailwind 4 for React Native) has to be the outermost wrapper.
module.exports = withUniwindConfig(config, {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind-types.d.ts',
})
