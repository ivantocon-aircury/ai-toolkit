# Shareable Messages

When the user asks for text meant to be posted elsewhere, such as a pull-request
description, a card or issue comment, a review comment, a commit message, or a
chat message, deliver the text itself inside a single fenced code block so it can
be copied as-is. Put any explanation or questions outside the block.

Write the text in Markdown, but use it sparingly: plain sentences first, and
only the formatting that helps the reader, such as a short list, inline code for
identifiers, or a link. Avoid headings, bold, tables, and nesting in short
messages.

Use a fence longer than any fence inside the message (for example four backticks
around text that contains triple backticks). Do not post the message to an
external service unless the user asks for that.
