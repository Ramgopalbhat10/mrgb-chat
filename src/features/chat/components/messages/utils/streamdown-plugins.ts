import { code } from '@streamdown/code'
import { createMermaidPlugin } from '@streamdown/mermaid'
import type { ComponentProps } from 'react'
import type { Streamdown } from 'streamdown'

const mermaid = createMermaidPlugin({
  config: {
    theme: 'dark',
  },
})

export const chatStreamdownPlugins: NonNullable<
  ComponentProps<typeof Streamdown>['plugins']
> = {
  code,
  mermaid,
}
