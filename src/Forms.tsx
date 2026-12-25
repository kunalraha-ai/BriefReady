import ring from './assets/form0.webp'
import star from './assets/form1.webp'
import stack from './assets/form2.webp'
import wave from './assets/form3.webp'

const artwork = [ring, star, stack, wave]
export function Form({ index }: { index: number }) {
  return <img className={'sculpture form-' + index} alt="" draggable={false} src={artwork[index]} />
}
