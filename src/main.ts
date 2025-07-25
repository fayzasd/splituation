import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

// PirmeVue Start
import PrimeVue from 'primevue/config'

// Themes and Core CSS
import 'primeflex/primeflex.css'
import 'primeicons/primeicons.css'

import Aura from '@primevue/themes/aura'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.use(PrimeVue, {
    theme: {
        preset: Aura,
        options: {
            prefix: 'p',
            darkModeSelector: 'system'
        }
    }
})

app.mount('#app')
