global using System.Data;

global using ZLogger;

global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.ChangeTracking;
global using Microsoft.EntityFrameworkCore.Diagnostics;
global using Microsoft.EntityFrameworkCore.Metadata.Builders;
global using Microsoft.EntityFrameworkCore.Storage;

global using Aether.Domain.BuildingBlocks.Common;
global using Aether.Messaging.EventLog.EntityFrameworkCore;
global using Aether.Ordering.Domain.Aggregates.OrderAggregate;
global using Aether.Ordering.Domain.Exceptions;
global using Aether.Ordering.Infrastructure.EntityConfigurations;
global using Aether.Ordering.Infrastructure.Idempotency;
