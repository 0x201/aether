global using System.Globalization;
global using System.Text.Json;

global using ClosedXML.Excel;

global using CsvHelper;

global using FluentValidation;

global using Aether.Domain.BuildingBlocks.Common;
global using Aether.SharedKernel.Commands;

global using Microsoft.EntityFrameworkCore;
global using Microsoft.Extensions.Logging;

global using Aether.Ordering.Application.Common.Interfaces;
global using Aether.Ordering.Application.Common.Models;
global using Aether.Ordering.Application.Queries;
global using Aether.Ordering.Domain.Aggregates.OrderAggregate;
global using Aether.Ordering.Domain.Constants;
global using Aether.Ordering.Domain.Events;
global using Aether.Ordering.Domain.Models;
global using Aether.SharedKernel.FileServices;
global using Aether.SharedKernel.FileServices.Abstraction;
global using Aether.SharedKernel.FileServices.Export;
global using Aether.SharedKernel.FileServices.Import;
global using Aether.SharedKernel.Utils;
global using ZLogger;
