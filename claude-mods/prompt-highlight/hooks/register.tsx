import type { Register } from 'claude-code'

const COLOR = 'claude'

export const register: Register = on => {
  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    // Only the person's own typed prompts; notifications and other agents' messages keep the engine's drawing.
    if (e.surface !== 'terminal' || e.props.origin.kind !== 'composer') {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box key="prompt-highlight" borderStyle="double" borderColor={COLOR} paddingX={1}>
        <Text bold color="inverseText" backgroundColor={COLOR}>
          {e.props.text}
        </Text>
      </Box>
    )
  })
}
