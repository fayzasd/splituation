<script setup lang="ts">
import { ref } from 'vue'
import TheWelcome from '../components/TheWelcome.vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Card from 'primevue/card'

const name = ref('')
const sayHi = ref(false)
</script>

<template lang="pug">
  main.flex.align-item-center.justify-conten-center.min-h-screen  
    Card(style="width: 25rem")
      template(#title) Welcome to PrimeVue
      template(#content)
        p(class="m-0") This is a sample page using components from PrimeVue library
        .flex.flex-column.gap-2.mt-4
          label(for="name") What is your name
          InputText(id="name" v-model="name")
      template(#footer)
        .flex.gap-2
          Button(label="Say hello" :disabled="!name" @click='sayHI = true')
          Button(label="Cancel" severity="secondary" style="margin-left: 0.5rem")

          span(v-if="sayHi") Hello {{name}}        
</template>
