module.exports = {
  "/api": {
    target:
      process.env["services__aether-commerce-api__https__0"] ||
      process.env["services__aether-commerce-api__http__0"] ||
      "http://localhost:3000",
    secure: process.env["NODE_ENV"] !== "development",
    changeOrigin: true,
  },
}
