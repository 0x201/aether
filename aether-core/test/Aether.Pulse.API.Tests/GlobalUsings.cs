global using System.Buffers.Binary;
global using System.Globalization;
global using System.Net;
global using System.Net.WebSockets;
global using System.Text;
global using System.Text.Json;
global using System.Threading.Channels;

global using Aether.Pulse.API.Application.Commands;
global using Aether.Pulse.API.Application.Enums;
global using Aether.Pulse.API.Application.Hubs;
global using Aether.Pulse.API.Application.Interfaces;
global using Aether.Pulse.API.Application.Models;
global using Aether.Pulse.API.Application.Queries;
global using Aether.Pulse.API.Application.Services;
global using Aether.Pulse.Domain.Entity;
global using Aether.Pulse.Infrastructure;
global using Aether.SharedKernel.Commands;
global using Aether.SharedKernel.Interceptors;
global using Aether.SharedKernel.Models;

global using Asp.Versioning;

global using Microsoft.AspNetCore.Builder;
global using Microsoft.AspNetCore.Hosting;
global using Microsoft.AspNetCore.Http;
global using Microsoft.AspNetCore.Mvc;
global using Microsoft.AspNetCore.SignalR;
global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.Diagnostics;
global using Microsoft.EntityFrameworkCore.Storage;
global using Microsoft.Extensions.Configuration;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.Hosting;
global using Microsoft.Extensions.Logging;
global using Microsoft.Extensions.Logging.Abstractions;
global using Microsoft.Extensions.Time.Testing;

global using Moq;

global using StackExchange.Redis;
