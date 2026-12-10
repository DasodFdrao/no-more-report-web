import { ref } from 'vue'

// 每个调用页持有独立实例，避免跨页面串状态
export function useToast() {
  const toast = ref(false)
  const toastMessage = ref('')

  function notify(message: string): void {
    toastMessage.value = message
    toast.value = true
  }

  return { toast, toastMessage, notify }
}
