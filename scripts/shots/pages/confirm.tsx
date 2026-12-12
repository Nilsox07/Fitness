// Rückfrage im App-Design (statt System-Dialog).
import { show } from '../shell'
import { ConfirmHost, askConfirm } from '../../../src/components/ui/ConfirmHost'

show(<ConfirmHost />)
setTimeout(
  () =>
    void askConfirm({
      title: '„Push“ löschen?',
      text: 'Deine Übungen und alle Trainings bleiben erhalten.',
      confirm: 'Löschen',
      danger: true,
    }),
  100,
)
