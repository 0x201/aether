import { ChangeDetectionStrategy, Component, input } from "@angular/core"
import { MatButtonModule } from "@angular/material/button"
import { MatIconModule } from "@angular/material/icon"
import { RouterLink } from "@angular/router"

import { Book } from "../../models/book.model"

@Component({
  selector: "app-book-card",
  standalone: true,
  imports: [MatButtonModule, MatIconModule, RouterLink],
  template: `
    <article class="book-card">
      <div class="book-art" aria-hidden="true">
        <mat-icon>auto_stories</mat-icon><span>THE KNOWLEDGE COLLECTION</span>
      </div>
      <div class="book-copy">
        <span class="eyebrow">ISBN {{ book().isbn }}</span>
        <h3>{{ book().title }}</h3>
        <p>{{ book().description || "Explore publication and author details for this title." }}</p>
        <div class="book-footer">
          <a
            mat-button
            [routerLink]="['/books', book().id]"
            [attr.aria-label]="'View details for ' + book().title"
            >View details<mat-icon iconPositionEnd>arrow_forward</mat-icon></a
          >
          <strong>{{ "$" + book().price }}</strong>
        </div>
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
    }
    .book-card {
      height: 100%;
      display: flex;
      flex-direction: column;
      background: white;
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      transition:
        transform 0.2s,
        box-shadow 0.2s;
    }
    .book-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 10px 30px #142e4b12;
    }
    .book-art {
      height: 132px;
      background: var(--blue-tint);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 22px;
      color: var(--navy);
      position: relative;
    }
    .book-art::after {
      content: "";
      position: absolute;
      width: 88px;
      height: 88px;
      border: 1px solid #163a6520;
      border-radius: 50%;
      right: 28px;
    }
    .book-art mat-icon {
      font-size: 52px;
      width: 52px;
      height: 52px;
    }
    .book-art span {
      font-size: 10px;
      letter-spacing: 0.17em;
      max-width: 90px;
      line-height: 1.8;
    }
    .book-copy {
      padding: 24px;
      display: flex;
      flex: 1;
      flex-direction: column;
    }
    .eyebrow {
      font-size: 10px;
      overflow-wrap: anywhere;
    }
    h3 {
      margin: 14px 0 10px;
      font-family: var(--font-display);
      font-size: 25px;
      line-height: 1.2;
    }
    p {
      margin: 0 0 24px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.6;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .book-footer {
      margin-top: auto;
      border-top: 1px solid var(--border);
      padding-top: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .book-footer a {
      margin-left: -12px;
    }
    strong {
      font-size: 17px;
      color: var(--navy);
      font-variant-numeric: tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookCard {
  readonly book = input.required<Book>()
}
