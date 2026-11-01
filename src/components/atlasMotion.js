// Exact critically damped motion: identical timing across display refresh rates.
export function advanceSpring(state, target, delta, frequency = 13) {
  if (delta <= 0) return
  const error = state.position - target
  const carry = state.velocity + frequency * error
  const decay = Math.exp(-frequency * delta)
  state.position = target + (error + carry * delta) * decay
  state.velocity = (state.velocity - frequency * carry * delta) * decay
}

export function springSettled(state, target) {
  return Math.abs(state.position - target) < .0005 && Math.abs(state.velocity) < .002
}
