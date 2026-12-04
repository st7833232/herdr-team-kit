import { expect, test } from 'claude-code/testing'

const row = (kind: 'composer' | 'sdk') => ({
  component: 'UserMessage' as const,
  props: { text: '我輸入的文字', origin: { kind }, isExpanded: true },
})

test('the person\'s own prompt is boxed and bold', async $ => {
  const ui = await $.ui.mount({ plugin: 'prompt-highlight', surface: 'terminal', ...row('composer') })
  expect(await ui.find({ key: 'prompt-highlight' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /我輸入的文字/ })).toBeDefined()
})

test('other rows keep the engine drawing', async ($, on) => {
  let reachedEngine = false
  on('ui.render', { component: 'UserMessage' }, ($, e) => {
    reachedEngine = true
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.text}</Text>
  })
  const ui = await $.ui.mount({ plugin: 'prompt-highlight', surface: 'terminal', ...row('sdk') })
  expect(await ui.find({ key: 'prompt-highlight' })).toBeUndefined()
  expect(reachedEngine).toBe(true)
})
