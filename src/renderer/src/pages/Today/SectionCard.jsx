import { memo } from 'react'
import NumberCard from './NumberCard'
import TextCard from './TextCard'
import './SectionCard.css'

// Editing one card replaces the day object in its parent. Keep the other mounted editors out of
// that render path: their callbacks safely read current data through refs, while every visual prop
// remains part of the comparison below.
function equalCardProps(previous, next) {
  return previous.section === next.section &&
    previous.value === next.value &&
    previous.valuePending === next.valuePending &&
    previous.animationDelay === next.animationDelay &&
    previous.dateTransitionDir === next.dateTransitionDir &&
    previous.isFullScreen === next.isFullScreen &&
    previous.favorite === next.favorite &&
    previous.closable === next.closable &&
    previous.collapsed === next.collapsed
}

// One record card: a slim stepper bar for number sections, an editor card for text sections.
function SectionCard(props) {
  return props.section.type === 'number' ? <NumberCard {...props} /> : <TextCard {...props} />
}

export default memo(SectionCard, equalCardProps)
