export class BookCreatedEevent {
  constructor(
    public readonly id: number,
    public readonly title: string,
    public readonly isbn: string,
    public readonly publishDate: string | null,
    public readonly price: string,
  ) {}
}
