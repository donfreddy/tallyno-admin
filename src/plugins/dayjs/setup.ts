import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/fr.js'

export function setupDayjs() {
  dayjs.locale('fr')
  dayjs.extend(relativeTime)
}
