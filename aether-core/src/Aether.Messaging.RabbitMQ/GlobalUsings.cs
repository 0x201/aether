global using System.Net.Sockets;
global using System.Text;
global using System.Text.Json;

global using Microsoft.Extensions.Logging;

global using Aether.Messaging.Abstractions;
global using Aether.Messaging.Abstractions.Events;

global using Polly;

global using RabbitMQ.Client;
global using RabbitMQ.Client.Events;
global using RabbitMQ.Client.Exceptions;

global using ZLogger;