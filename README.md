# MARKETMATE AI
### Shop smarter. Spend better.

**An AI-powered market discovery and shopping intelligence platform starting in Calabar, Cross River State, Nigeria.**

---

## About the Project

MARKETMATE AI is an intelligent digital marketplace designed to make everyday shopping easier, smarter and more convenient.

It connects customers with local market sellers, helping shoppers discover products, compare prices, organise shopping lists, plan purchases around their budgets and communicate with sellers.

Starting in Calabar, the platform focuses on bringing fragmented market information into one accessible digital experience.

Our vision is to build a scalable shopping intelligence ecosystem that can expand across Nigeria and eventually other African markets.

## The Problem

Shopping in traditional markets can require customers to visit multiple sellers and locations to:

- Find available products.
- Compare prices.
- Confirm product availability.
- Identify reliable sellers.
- Plan purchases within a limited budget.

Market information is often fragmented, making shopping and budgeting more difficult.

MARKETMATE AI aims to address these challenges through digital market discovery, intelligent price comparison and AI-powered shopping assistance.

## Our Solution

MARKETMATE AI brings customers, local traders and administrators together through an intelligent shopping platform.

Customers can discover products, compare available seller offers, plan their shopping budgets and submit orders or quotation requests.

Sellers can manage their digital storefronts, update prices, receive customer requests and manage orders.

The AI assistant provides conversational shopping guidance based on available marketplace information.

## Key Features

### 1. Customer Platform

- Product discovery and search.
- Local market exploration.
- Seller and product listings.
- Price comparison across available offers.
- Measurement-aware price comparison.
- Shopping cart and order requests.
- Budget-based shopping assistance.
- Shopping list organisation.
- Order history and order confirmation.

### 2. AI Shopping Assistant

- Conversational shopping assistance.
- Google Gemini AI integration.
- Voice-based shopping input.
- Nigerian, UK and US English speech recognition options.
- Shopping list generation.
- Budget planning and Naira budget normalisation.
- Product and seller recommendations based on available marketplace records.
- Offline assistant fallback.
- Error recovery when live AI connectivity fails.

### 3. Seller Dashboard

- Digital storefront management.
- Product creation and editing.
- Price and availability updates.
- Incoming order notifications.
- Order management.
- Customer quotation requests.
- Inline quotation responses.
- Order status monitoring.
- Seller alert acknowledgement.

### 4. Administration Dashboard

- Seller management and approval.
- Product management.
- Order monitoring.
- Community price report moderation.
- Platform overview and management tools.

### 5. Offline-First Shopping Experience

MARKETMATE AI includes local data caching to improve accessibility when internet connectivity is unavailable.

Features include:

- IndexedDB-based local storage.
- Offline caching of market information.
- Cached seller offers and product prices.
- Offline shopping list storage.
- Manual offline data refresh.
- Offline data management controls.
- Simulated offline mode.
- Automatic switching to the offline shopping assistant.

### 6. MarketMate Pay — Simulated Payment System

The prototype includes a demonstration payment experience featuring:

- Debit and credit card simulation.
- Instant bank transfer simulation.
- Nigerian bank USSD simulation.
- Pay on Delivery.
- Simulated payment verification.
- Payment confirmation screens.
- Transaction references.
- Digital receipts.
- Payment information displayed in order history and seller views.

**Important:** MarketMate Pay is currently a simulated payment system. It does not process real payments or charge actual bank accounts or cards.

---

## Hackathon Sprint Contributions

The following improvements and implementations were completed during the hackathon development process.

### 1. Live Gemini AI Integration

- Integrated Google's Gemini AI through a server-side Express endpoint.
- Connected the MarketMate Assistant to available marketplace records.
- Implemented product, seller, market and price data grounding.
- Reduced the risk of the assistant inventing product prices or seller information.
- Added switching between Live Gemini AI and the Offline Engine.
- Implemented network error recovery, retry and offline fallback behaviour.

### 2. Voice-Based Shopping

- Integrated browser-based speech recognition using the Web Speech API.
- Added Nigerian, UK and US English locale options.
- Implemented automatic Naira budget normalisation.
- Added automatic message submission options.
- Added a built-in demonstration voice prompt for testing.

### 3. Seller Notifications and Quote Management

- Implemented automated seller notification alerts.
- Added alerts for order status changes.
- Added notifications for customer quotation requests.
- Enabled sellers to inspect order status transitions.
- Added inline quotation responses.
- Added alert acknowledgement functionality.

### 4. Offline-First Market Intelligence

- Implemented an IndexedDB offline caching engine.
- Added structured local storage for markets, seller offers and product prices.
- Added offline shopping list storage.
- Added manual offline refresh controls.
- Added offline data management settings.
- Implemented simulated offline mode.
- Added automatic switching to the offline assistant when connectivity is unavailable.

### 5. Simulated Payment and Checkout

- Developed the MarketMate Pay demonstration checkout flow.
- Added card, bank transfer, USSD and Pay on Delivery simulation options.
- Implemented simulated payment verification.
- Added payment confirmation screens.
- Generated demonstration transaction references and digital receipts.
- Connected receipts to order confirmation, order history and seller views.

### 6. Deployment Improvements

- Fixed reported Cloud Run startup errors.
- Corrected server-side TypeScript import handling for native Node.js execution.
- Improved Express production fallback routing.
- Improved production static-file serving.
- Hardened production server configuration.

### Sprint Development Summary

These improvements extend MARKETMATE AI beyond a basic marketplace prototype by introducing live AI integration, voice interaction, offline accessibility, seller communication, simulated payments and deployment improvements.

---

## Initial Market Focus

MARKETMATE AI initially focuses on four markets in Calabar:

- Marian Market
- Watt Market
- Ikot Ansa Market
- 8 Miles Market

These markets form the initial geographical focus for the platform's market discovery and shopping intelligence experience.

## Technology and AI Tools

The development environment and tools documented during development include:

- Google AI Studio
- Google Gemini AI
- React-based frontend
- Node.js
- Express.js
- TypeScript
- IndexedDB
- Browser Web Speech API
- Google Cloud Run deployment environment

Additional dependencies and exact versions are documented in the project's package configuration.

## System Architecture

MARKETMATE AI combines a customer-facing marketplace, seller management tools, administrative controls and an AI shopping assistant.

The AI assistant communicates with a server-side Gemini endpoint and uses available marketplace records to ground its responses.

An offline engine and IndexedDB caching provide fallback functionality when network connectivity is unavailable.

## Team

**Project Name:** MARKETMATE AI  
**Participation:** Solo Entry  
**Team Size:** 1  

**Founder and Developer:** Nathan Michael Thomas

Responsibilities:

- Product concept and development.
- Frontend development.
- Backend and AI integration.
- User interface design.
- Feature implementation.
- Testing and debugging.
- Documentation.
- Project presentation.

## AI Tools Used

- Google AI Studio.
- Google Gemini.

AI tools were used to assist with development, implementation, debugging and testing.

## Project Status

**Status: Interactive Hackathon Prototype**

MARKETMATE AI currently demonstrates its customer, seller and administration experiences using sample marketplace records and simulated workflows where applicable.

The prototype includes live Gemini integration, but real-world market coverage, verified seller onboarding, continuously updated prices, production payment processing and operational delivery services require further development.

The payment experience is simulated and does not process real financial transactions.

## Future Development

Our planned development priorities include:

- Real seller registration and verification.
- Wider market and product coverage.
- Continuously updated market prices.
- Community-powered price reporting.
- Real payment gateway integration.
- Delivery partner integration.
- Improved location-based market discovery.
- More advanced multilingual voice shopping.
- Expansion into additional Nigerian cities.
- International expansion.

## Vision

We believe shopping should be more transparent, accessible and intelligent.

MARKETMATE AI is starting in Calabar with the ambition of making market discovery and everyday shopping smarter across Nigeria and beyond.

**Starting in Calabar. Built for a bigger market.**

---

## Demo Video

Public demonstration video: To be added.

## Repository

GitHub: https://github.com/nt6592147-commits/market-mate-ai

## License

To be determined.
