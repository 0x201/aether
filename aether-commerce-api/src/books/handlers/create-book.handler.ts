import { CommandHandler, EventBus, ICommandHandler } from "@nestjs/cqrs"

import { BooksService } from "../books.service.js"
import { CreateBookCommand } from "../commands/create-book.command.js"
import { BookCreatedEevent } from "../events/book-created.event.js"

@CommandHandler(CreateBookCommand)
export class CreateBookHandler implements ICommandHandler<CreateBookCommand> {
  constructor(
    private eventBus: EventBus,
    private bookService: BooksService,
  ) {}

  async execute(command: CreateBookCommand): Promise<number> {
    const entity = await this.bookService.insert(command)

    this.eventBus.publish(
      new BookCreatedEevent(entity.id, entity.title, entity.isbn, entity.publishDate, entity.price),
    )

    return entity.id
  }
}
