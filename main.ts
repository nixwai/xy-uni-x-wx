import App from './App.uvue'
import { createSSRApp } from 'vue'
import { createStore } from './stores'

/** 创建 uni-app x 应用实例并挂载 Pinia。 */
export function createApp() {
  const app = createSSRApp(App)
  app.use(createStore())
  return {
    app,
  }
}
