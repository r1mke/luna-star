<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-light.svg">
    <img src="public/brand/logo.svg" alt="Luna Star" width="260">
  </picture>
</p>

# Luna Star

Fashion webshop with customer accounts, exchange requests and a full admin panel. This is a portfolio project: the shop is fictional, orders are not delivered and nothing is charged. It was built with the help of Claude Code.

**Next.js · React · TypeScript · Tailwind CSS · Prisma · PostgreSQL · Auth.js · Vitest · Playwright**

> The user interface is in Bosnian. Customers and orders in the screenshots are made up.

## Shop

![Home page](docs/images/desktop-home.jpg)

| Category with filters | Product page |
|---|---|
| ![Category page with size, color and price filters](docs/images/desktop-category.jpg) | ![Product page with color and size selection](docs/images/desktop-product.jpg) |

- Filters, sorting and pagination kept in the URL, so every list can be shared
- Search with suggestions
- Colors and sizes with their own stock, sales and bundles
- Cart and checkout with cash on delivery, with or without an account
- Customer account with orders, addresses, wishlist and exchange requests

### On a phone

| Home | Category | Product |
|---|---|---|
| ![Home page on a phone](docs/images/mobile-home.jpg) | ![Category page on a phone](docs/images/mobile-category.jpg) | ![Product page on a phone](docs/images/mobile-product.jpg) |

## Admin panel

![Admin dashboard](docs/images/admin-dashboard.jpg)

| Products | Exchanges and returns |
|---|---|
| ![Product list with stock warnings](docs/images/admin-products.jpg) | ![List of exchange requests](docs/images/admin-exchanges.jpg) |

- Orders from confirmation to delivery, including returns
- Products, categories, sales, bundles and home page sections
- Customers, reports and e-mail templates

## How it works

- **The server decides prices.** The browser sends only product ids and quantities; prices, discounts and shipping are calculated on the server.
- **Stock cannot go below zero.** It is reduced with a conditional update inside a transaction, so two customers cannot buy the last piece.
- **One set of validation rules.** Forms and the server share the same zod schemas.
- **Business rules are pure functions** in `src/domain`, covered by unit tests.

## Running locally

Requires Node.js 24 and Docker.

```bash
npm ci
cp .env.example .env
npm run db:up        # PostgreSQL in Docker
npm run db:deploy    # migrations
npm run db:seed      # demo catalog
npm run dev          # http://localhost:3000
```

`npm run check` runs type checking, linting, formatting, unit tests and the build.

## Documentation (Bosnian)

- [Analysis and specification](docs/01-analiza.md)
- [Build plan](docs/03-plan-izrade.md)
- [Progress log](PROGRESS.md)
- [Test photos and licenses](test-assets/README.md)
