using System.Diagnostics.CodeAnalysis;
using System.Net;
using System.Runtime.CompilerServices;

namespace Aether.SharedKernel.Models;

public record Result
{
    public HttpStatusCode Status { get; set; }
    public string Message { get; set; } = "Request Successfully";

    public static Result Success(string message)
    {
        return new Result
        {
            Status = HttpStatusCode.OK,
            Message = message,
        };
    }

    public static Result Failure(HttpStatusCode status, string message)
    {
        return new Result
        {
            Status = status,
            Message = message,
        };
    }
}


public record Result<T> : Result
    where T : class
{
    public required T? Data { get; set; }

    public static Result<T> Success(T data, string? message = null)
    {
        return new Result<T>
        {
            Status = HttpStatusCode.OK,
            Message = message ?? "Request Successfully",
            Data = data
        };
    }

    public static Result<T> Failure(HttpStatusCode status, string message, T? data)
    {
        return new Result<T>
        {
            Status = status,
            Message = message,
            Data = data,
        };
    }
}

public sealed record Error(HttpStatusCode Status, string Message);

[Union]
public struct Result<T, TError> : IUnion
    where TError : class
{
    private readonly T? _value;
    private readonly TError? _error;
    private readonly bool _isSuccess;

    public Result(T value)
    {
        _value = value;
        _error = null;
        _isSuccess = true;
    }

    public Result(TError error)
    {
        _value = default;
        _error = error;
        _isSuccess = false;
    }

    public object? Value => _isSuccess ? _value : _error;
    public bool HasValue => _isSuccess || _error is not null;

    public bool TryGetValue([MaybeNullWhen(false)] out T value)
    {
        value = _value;
        return _isSuccess;
    }

    public bool TryGetError([NotNullWhen(true)] out TError? error)
    {
        error = _error;
        return !_isSuccess;
    }

    public static Result<T, TError> Success(T value) => new(value);
    public static Result<T, TError> Failure(TError error) => new(error);
}