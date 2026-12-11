import { Schema } from 'effect'
import { Runtime, type Update } from 'foldkit'
import { Document, HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'

import { challenges, goal, meters } from './ledger'

const accepted = import.meta.glob('../reports/*.json', {
  eager: true,
  import: 'default',
})
const height = meters(Object.values(accepted))
export const Model = Schema.Struct({ show: Schema.Boolean })
export type Model = typeof Model.Type
export const Message = defineMessageUnion({ ClickedChallengeList: {} })
export type Message = typeof Message.Type
export const init: Runtime.ApplicationInit<Model, Message> = () => ({
  model: { show: true },
})
export const update = (model: Model, message: Message) =>
  Message.match<Update.Return<Model, Message>>(message, {
    ClickedChallengeList: () => ({ model: { show: !model.show } }),
  })
export const view = (model: Model, h: HtmlBuilder<Message>): Document => ({
  title: 'Climbing the Matterhorn',
  body: h.main(
    [],
    [
      h.h1([], ['Climbing the Matterhorn']),
      h.p([], [height + ' publicly reproduced conditions / ' + goal + ' catalogue rows']),
      h.p(
        [],
        [
          'Basel pilot: 103 conditions mapped to checks, 26 with outcomes, 11 with a pass or fail. Independent condition receipts earn meters.',
        ],
      ),
      h.button(
        [h.OnClick(Message.ClickedChallengeList())],
        [model.show ? 'Hide challenges' : 'Show challenges'],
      ),
      ...(model.show
        ? [
            h.ul(
              [],
              challenges.map(task =>
                h.li(
                  [],
                  [
                    h.a([h.Href(task.url)], [task.title + ' (PDF)']),
                    h.p([], [task.check]),
                  ],
                ),
              ),
            ),
          ]
        : []),
      h.a(
        [
          h.Href(
            'https://github.com/blackmath88/climbing-the-matterhorn#work-a-challenge',
          ),
        ],
        ['Work a challenge on GitHub'],
      ),
    ],
  ),
})
